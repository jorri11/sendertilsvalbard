import { createSession, deleteSession, findValidInvite, normalizeInviteCode, verifyPassword } from '#lib/server/auth.ts';
import { getUserByEmail } from '#lib/server/db.ts';
import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
  if (locals.user) redirect(303, '/admin');
};

export const actions: Actions = {
  login: async ({ cookies, request }) => {
    const form = await request.formData();
    const email = String(form.get('email') ?? '').trim().toLowerCase();
    const password = String(form.get('password') ?? '');
    const user = getUserByEmail(email);

    if (!user) {
      // New admins sign in the first time with the one-time code they were sent.
      const invite = findValidInvite(password, email);
      if (invite) {
        cookies.set('invite', normalizeInviteCode(password), {
          path: '/set-password',
          httpOnly: true,
          sameSite: 'lax',
          secure: process.env.NODE_ENV === 'production',
          maxAge: 60 * 30
        });
        redirect(303, '/set-password');
      }
    }

    if (!user || !verifyPassword(password, user.password_hash)) {
      return fail(400, { message: 'Feil e-post, passord eller kode.', email });
    }

    const session = createSession(user.id);
    cookies.set('session', session.id, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      expires: new Date(session.expires)
    });

    redirect(303, '/admin');
  },
  logout: async ({ cookies }) => {
    deleteSession(cookies.get('session'));
    cookies.delete('session', { path: '/' });
    redirect(303, '/');
  }
};
