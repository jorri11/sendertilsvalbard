import {
  createAdminInvite,
  createAdminUser,
  getPendingInvite,
  listPendingInvites,
  minPasswordLength,
  revokeInvite
} from '#lib/server/auth.ts';
import {
  getPendingAdminRequest,
  getUserByEmail,
  listPendingAdminRequests,
  listUsers,
  markAdminRequestDenied
} from '#lib/server/db.ts';
import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
  if (!locals.user?.is_superuser) error(403, 'Kun superbruker kan administrere admins.');

  return {
    users: listUsers(),
    adminRequests: listPendingAdminRequests(),
    invites: listPendingInvites(),
    loginUrl: new URL('/login', url.origin).toString()
  };
};

export const actions: Actions = {
  create: async ({ locals, request }) => {
    if (!locals.user?.is_superuser) error(403, 'Kun superbruker kan opprette admins.');

    const form = await request.formData();
    const email = String(form.get('email') ?? '').trim().toLowerCase();
    const password = String(form.get('password') ?? '');

    if (!email) {
      return fail(400, { message: 'E-post må fylles ut.', email });
    }

    if (getUserByEmail(email)) {
      return fail(400, { message: 'Denne adminbrukeren finnes allerede.', email });
    }

    // No password: send an invite code so the new admin chooses their own.
    if (!password) {
      const invite = createAdminInvite(email, { createdBy: locals.user.id });
      return { invite: { email, ...invite } };
    }

    if (password.length < minPasswordLength) {
      return fail(400, { message: `Passordet må ha minst ${minPasswordLength} tegn.`, email });
    }

    try {
      createAdminUser(email, password);
    } catch {
      return fail(400, { message: 'Denne adminbrukeren finnes allerede.', email });
    }

    return { success: true };
  },
  approveRequest: async ({ locals, request }) => {
    if (!locals.user?.is_superuser) error(403, 'Kun superbruker kan godkjenne adminforespørsler.');

    const form = await request.formData();
    const id = Number(form.get('id'));
    const adminRequest = getPendingAdminRequest(id);

    if (!adminRequest) {
      return fail(404, { message: 'Forespørselen finnes ikke lenger.' });
    }

    if (getUserByEmail(adminRequest.email)) {
      return fail(400, { message: 'Denne adminbrukeren finnes allerede.' });
    }

    const invite = createAdminInvite(adminRequest.email, { createdBy: locals.user.id, adminRequestId: id });

    return { invite: { email: adminRequest.email, ...invite } };
  },
  denyRequest: async ({ locals, request }) => {
    if (!locals.user?.is_superuser) error(403, 'Kun superbruker kan avslå adminforespørsler.');

    const form = await request.formData();
    const id = Number(form.get('id'));

    markAdminRequestDenied(id);

    return { denied: true };
  },
  regenerateInvite: async ({ locals, request }) => {
    if (!locals.user?.is_superuser) error(403, 'Kun superbruker kan lage nye koder.');

    const form = await request.formData();
    const existing = getPendingInvite(Number(form.get('id')));

    if (!existing) {
      return fail(404, { message: 'Invitasjonen finnes ikke lenger.' });
    }

    const invite = createAdminInvite(existing.email, { createdBy: locals.user.id });

    return { invite: { email: existing.email, ...invite } };
  },
  revokeInvite: async ({ locals, request }) => {
    if (!locals.user?.is_superuser) error(403, 'Kun superbruker kan trekke tilbake invitasjoner.');

    const form = await request.formData();
    revokeInvite(Number(form.get('id')));

    return { revoked: true };
  }
};
