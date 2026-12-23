import { createSession, findValidInvite, minPasswordLength, redeemAdminInvite } from '#lib/server/auth.ts';
import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ cookies, locals }) => {
  if (locals.user) redirect(303, '/admin');

  const invite = findValidInvite(cookies.get('invite'));
  if (!invite) {
    cookies.delete('invite', { path: '/set-password' });
    redirect(303, '/login');
  }

  return { email: invite.email, minPasswordLength };
};

export const actions: Actions = {
  default: async ({ cookies, request }) => {
    const code = cookies.get('invite');
    const invite = findValidInvite(code);
    if (!code || !invite) {
      cookies.delete('invite', { path: '/set-password' });
      return fail(400, { message: 'Koden er utløpt eller allerede brukt. Be om en ny kode.' });
    }

    const form = await request.formData();
    const password = String(form.get('password') ?? '');
    const confirm = String(form.get('confirm') ?? '');

    if (password.length < minPasswordLength) {
      return fail(400, { message: `Passordet må ha minst ${minPasswordLength} tegn.` });
    }

    if (password !== confirm) {
      return fail(400, { message: 'Passordene er ikke like.' });
    }

    const userId = redeemAdminInvite(code, password);
    if (!userId) {
      return fail(400, { message: 'Kunne ikke opprette brukeren. Koden kan være brukt, eller brukeren finnes allerede.' });
    }

    cookies.delete('invite', { path: '/set-password' });

    const session = createSession(userId);
    cookies.set('session', session.id, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      expires: new Date(session.expires)
    });

    redirect(303, '/admin');
  }
};
