import { redirect } from "@sveltejs/kit";
import type { Handle } from "@sveltejs/kit/hooks";
import { bootstrapAdminUser, getUserFromSession } from "#lib/server/auth.ts";
import { migrateDatabase } from "#lib/server/db.ts";

let bootstrapComplete = false;

export const handle: Handle = async ({ event, resolve }) => {
  const host = event.request.headers.get("host")?.split(":")[0].toLowerCase();
  const isBareDomain = host === "sendertilsvalbard.no";
  const isSafeNavigation =
    event.request.method === "GET" || event.request.method === "HEAD";

  if (isBareDomain && isSafeNavigation) {
    const url = new URL(event.url);
    url.protocol = "https:";
    url.hostname = "www.sendertilsvalbard.no";
    throw redirect(308, url, { external: true });
  }

  if (!bootstrapComplete) {
    migrateDatabase();
    bootstrapAdminUser();
    bootstrapComplete = true;
  }

  event.locals.user = getUserFromSession(event.cookies.get("session"));

  const isAdminPath = event.url.pathname.startsWith("/admin");
  if (isAdminPath && !event.locals.user) {
    if (isSafeNavigation) throw redirect(303, "/login");
    else return new Response("Not logged in", { status: 401 });
  }

  return resolve(event);
};
