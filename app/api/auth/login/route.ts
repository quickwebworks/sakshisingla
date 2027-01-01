import { NextResponse } from 'next/server';
import { signInSuperAdmin } from '@/lib/admin-login';

export async function POST(req: Request) {
  try {
    const status = await signInSuperAdmin(await req.json());
    if (status === 200) return NextResponse.json({ ok: true });
    const error = status === 503 ? 'Administrator sign-in is unavailable.' : 'Invalid credentials';
    return NextResponse.json({ error }, { status });
  } catch {
    return NextResponse.json({ error: 'Could not sign in.' }, { status: 400 });
  }
}
