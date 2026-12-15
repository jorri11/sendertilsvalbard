import { db, getFirstUser, getUserByEmail, type User } from './db.js';
import { adminInvites, adminRequests, sessions, users } from './db/schema.js';
import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { and, asc, eq, gt, isNull, sql } from 'drizzle-orm';

const sessionDays = 14;
const inviteDays = 7;
export const minPasswordLength = 12;

export type SessionUser = Pick<User, 'id' | 'email' | 'is_superuser'>;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const storedHash = Buffer.from(hash, 'hex');
  return storedHash.length === candidate.length && timingSafeEqual(storedHash, candidate);
}

export function ensureEnvAdmin(): void {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    ensureAtLeastOneSuperuser();
    return;
  }

  const existing = getUserByEmail(email);
  if (existing) {
    db.update(users).set({ is_superuser: 1 }).where(eq(users.email, email)).run();
    return;
  }

  db.insert(users).values({ email, password_hash: hashPassword(password), is_superuser: 1 }).run();
}

export function ensureAtLeastOneSuperuser(): void {
  const existing = db.select({ id: users.id }).from(users).where(eq(users.is_superuser, 1)).limit(1).get();
  if (existing) return;

  const firstUser = getFirstUser();
  if (!firstUser) return;

  db.update(users).set({ is_superuser: 1 }).where(eq(users.id, firstUser.id)).run();
}

export function createAdminUser(email: string, password: string): void {
  db.insert(users).values({ email, password_hash: hashPassword(password), is_superuser: 0 }).run();
}

export function createSession(userId: number): { id: string; expires: string } {
  const id = randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + sessionDays * 24 * 60 * 60 * 1000).toISOString();
  db.insert(sessions).values({ id, user_id: userId, expires_at: expires }).run();
  return { id, expires };
}

export function getUserFromSession(sessionId: string | undefined): SessionUser | null {
  if (!sessionId) return null;
  const row = db
    .select({ id: users.id, email: users.email, is_superuser: users.is_superuser })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.user_id))
    .where(and(eq(sessions.id, sessionId), sql`${sessions.expires_at} > datetime('now')`))
    .get();
  return row ?? null;
}

export function deleteSession(sessionId: string | undefined): void {
  if (!sessionId) return;
  db.delete(sessions).where(eq(sessions.id, sessionId)).run();
}

let adminBootstrapComplete = false;

export function bootstrapAdminUser(): void {
  if (adminBootstrapComplete) return;
  ensureEnvAdmin();
  adminBootstrapComplete = true;
}

// --- Admin invites -------------------------------------------------------
// A superuser approves a request (or invites an email directly) and gets a
// one-time code to send to the new admin. The new admin logs in with their
// email and the code, and is then asked to choose their own password.
// Only a SHA-256 hash of the code is stored.

// Crockford-style alphabet without easily confused characters (0/O, 1/I/L, U).
const inviteAlphabet = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
const inviteGroups = 4;
const inviteGroupLength = 4;

export type PendingInvite = { id: number; email: string; expires_at: string; created_at: string };
export type ValidInvite = { id: number; email: string };

function generateInviteCode(): string {
  const groups: string[] = [];
  for (let g = 0; g < inviteGroups; g += 1) {
    let group = '';
    for (let i = 0; i < inviteGroupLength; i += 1) {
      group += inviteAlphabet[randomInt(inviteAlphabet.length)];
    }
    groups.push(group);
  }
  return groups.join('-');
}

export function normalizeInviteCode(code: string): string {
  return code.toUpperCase().replace(/[^0-9A-Z]/g, '');
}

function hashInviteCode(code: string): string {
  return createHash('sha256').update(normalizeInviteCode(code)).digest('hex');
}

export function looksLikeInviteCode(code: string): boolean {
  const normalized = normalizeInviteCode(code);
  return normalized.length === inviteGroups * inviteGroupLength && [...normalized].every((c) => inviteAlphabet.includes(c));
}

/**
 * Creates a new invite for `email` and returns the plain code. Any earlier
 * unused invites for the same email are removed so only the newest code works.
 */
export function createAdminInvite(
  email: string,
  options: { createdBy?: number; adminRequestId?: number } = {}
): { code: string; expiresAt: string } {
  const code = generateInviteCode();
  const expiresAt = new Date(Date.now() + inviteDays * 24 * 60 * 60 * 1000).toISOString();

  db.transaction((tx) => {
    tx.delete(adminInvites).where(and(eq(adminInvites.email, email), isNull(adminInvites.used_at))).run();
    tx.insert(adminInvites)
      .values({
        email,
        code_hash: hashInviteCode(code),
        admin_request_id: options.adminRequestId ?? null,
        created_by: options.createdBy ?? null,
        expires_at: expiresAt
      })
      .run();
    if (options.adminRequestId) {
      tx.update(adminRequests).set({ status: 'approved' }).where(eq(adminRequests.id, options.adminRequestId)).run();
    }
  });

  return { code, expiresAt };
}

/** Finds an unused, unexpired invite by code (and email, if given). */
export function findValidInvite(code: string | undefined, email?: string): ValidInvite | null {
  if (!code || !looksLikeInviteCode(code)) return null;
  const conditions = [
    eq(adminInvites.code_hash, hashInviteCode(code)),
    isNull(adminInvites.used_at),
    gt(adminInvites.expires_at, new Date().toISOString())
  ];
  if (email) conditions.push(eq(adminInvites.email, email));
  const row = db
    .select({ id: adminInvites.id, email: adminInvites.email })
    .from(adminInvites)
    .where(and(...conditions))
    .get();
  return row ?? null;
}

/**
 * Creates the admin user with the chosen password and marks the invite used.
 * Returns the new user id, or null if the invite is no longer valid or the
 * user already exists.
 */
export function redeemAdminInvite(code: string, password: string): number | null {
  const invite = findValidInvite(code);
  if (!invite) return null;
  if (getUserByEmail(invite.email)) return null;

  return db.transaction((tx) => {
    const marked = tx
      .update(adminInvites)
      .set({ used_at: new Date().toISOString() })
      .where(and(eq(adminInvites.id, invite.id), isNull(adminInvites.used_at)))
      .run();
    if (marked.changes !== 1) return null;

    const user = tx
      .insert(users)
      .values({ email: invite.email, password_hash: hashPassword(password), is_superuser: 0 })
      .returning({ id: users.id })
      .get();
    return user.id;
  });
}

export function listPendingInvites(): PendingInvite[] {
  return db
    .select({ id: adminInvites.id, email: adminInvites.email, expires_at: adminInvites.expires_at, created_at: adminInvites.created_at })
    .from(adminInvites)
    .where(isNull(adminInvites.used_at))
    .orderBy(asc(adminInvites.created_at))
    .all();
}

export function getPendingInvite(id: number): PendingInvite | null {
  return (
    db
      .select({ id: adminInvites.id, email: adminInvites.email, expires_at: adminInvites.expires_at, created_at: adminInvites.created_at })
      .from(adminInvites)
      .where(and(eq(adminInvites.id, id), isNull(adminInvites.used_at)))
      .get() ?? null
  );
}

export function revokeInvite(id: number): void {
  db.delete(adminInvites).where(and(eq(adminInvites.id, id), isNull(adminInvites.used_at))).run();
}
