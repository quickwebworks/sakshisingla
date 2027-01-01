import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LockKeyhole } from 'lucide-react';
import { signInSuperAdmin } from '@/lib/admin-login';
import { getAdminFromCookie } from '@/lib/jwt';

export const metadata = { title: 'Super admin sign-in | Sakshi Singla', robots: { index: false, follow: false } };

async function signIn(form: FormData) {
  'use server';
  const status = await signInSuperAdmin({ email: form.get('email'), password: form.get('password') });
  if (status === 200) redirect('/dashboard/users');
  redirect('/admin/login?error=' + (status === 503 ? 'setup' : 'credentials'));
}

export default async function SuperAdminLogin({ searchParams }: { searchParams: { error?: string } }) {
  if (await getAdminFromCookie()) redirect('/dashboard/users');

  return <main className="grid min-h-screen place-items-center bg-warm-white px-5 py-10">
    <section className="w-full max-w-md rounded-3xl border border-sage/30 bg-ivory p-7 sm:p-10">
      <LockKeyhole size={24} className="mb-5 text-forest" aria-hidden />
      <h1 className="font-display text-3xl text-forest-deep">Super admin sign-in</h1>
      <form action={signIn} className="my-6 grid gap-4">
        <label className="text-sm font-medium">Admin email
          <input name="email" type="email" required autoComplete="username" className="input-field mt-1" />
        </label>
        <label className="text-sm font-medium">Password
          <input name="password" type="password" required autoComplete="current-password" className="input-field mt-1" />
        </label>
        {searchParams.error && <p role="alert" className="text-sm text-red-700">
          {searchParams.error === 'setup' ? 'Administrator sign-in is unavailable. Check the server configuration.' : 'The email or password was incorrect.'}
        </p>}
        <button type="submit" className="rounded-full bg-forest px-5 py-3 font-medium text-white">Sign in</button>
      </form>
      <Link className="text-sm text-forest underline" href="/login">Client or dietitian sign-in</Link>
    </section>
  </main>;
}
