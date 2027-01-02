'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { authCallbackUrl, clientAuthLink } from '@/lib/login-destination';
import { supabaseBrowser } from '@/lib/supabase/client';

export default function SignupForm({ destination }: { destination: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const login = clientAuthLink('/login', destination);

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const fullName = String(fields.get('name') ?? '').trim();
    const email = String(fields.get('email') ?? '').trim();
    const password = String(fields.get('password') ?? '');
    if (!fullName) {
      setError('Enter your full name.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const { data, error: authError } = await supabaseBrowser().auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: authCallbackUrl(window.location.origin, destination),
          data: { full_name: fullName },
        },
      });

      if (authError && authError.code !== 'user_already_exists' && authError.code !== 'email_exists') {
        if (authError.code === 'weak_password') setError(authError.message || 'Choose a stronger password.');
        else if (authError.status === 429) setError('Please wait a moment before trying again.');
        else if (authError.code === 'signup_disabled' || authError.code === 'email_provider_disabled') {
          setError('Email registration is currently unavailable. Please contact Sakshi for help.');
        } else if (authError.code === 'email_address_invalid') setError('Enter a valid email address.');
        else setError('We could not complete registration. Please try again.');
        return;
      }

      form.reset();
      if (data?.session) {
        router.replace(destination);
        router.refresh();
        return;
      }
      setSubmitted(true);
    } catch {
      setError('Registration could not reach the server. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return <main className="grid min-h-screen place-items-center bg-warm-white px-5 py-10 text-forest-deep">
    <section className="w-full max-w-md rounded-3xl border border-sage/30 bg-ivory p-7 sm:p-10">
      {submitted ? <>
        <h1 className="font-display text-3xl">Check your email</h1>
        <p className="mt-3 text-sm text-charcoal-soft" role="status">
          For a new account, open the confirmation link in this browser to finish signing up.
          If you already have an account, sign in with your password.
        </p>
        <Link className="mt-6 inline-block rounded-full bg-forest px-5 py-3 text-sm font-medium text-white" href={login}>Go to sign in</Link>
      </> : <>
        <h1 className="font-display text-3xl">Create a client account</h1>
        <p className="mt-2 text-sm text-charcoal-soft">Use this account to buy a nutrition package and visit your client dashboard.</p>
        <form className="my-6 grid gap-4" onSubmit={register}>
          <label className="text-sm font-medium" htmlFor="signup-name">Full name
            <input className="input-field mt-1" id="signup-name" name="name" type="text" autoComplete="name" maxLength={80} required />
          </label>
          <label className="text-sm font-medium" htmlFor="signup-email">Email address
            <input className="input-field mt-1" id="signup-email" name="email" type="email" autoComplete="email" required />
          </label>
          <label className="text-sm font-medium" htmlFor="signup-password">Password
            <input className="input-field mt-1" id="signup-password" name="password" type="password" autoComplete="new-password" required />
          </label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <button disabled={busy} className="rounded-full bg-forest px-5 py-3 font-medium text-white disabled:opacity-60">
            {busy ? 'Creating account…' : 'Sign up'}
          </button>
        </form>
        <p className="text-center text-sm">Already registered? <Link className="font-medium underline" href={login}>Sign in</Link></p>
      </>}
    </section>
  </main>;
}
