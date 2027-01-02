import { loginDestination } from '@/lib/login-destination';
import { supabaseServer } from '@/lib/supabase/server';

function redirectTo(path: string) {
  // A relative Location keeps the browser on the public host behind a reverse proxy.
  return new Response(null, { status: 303, headers: { Location: path, 'Cache-Control': 'private, no-store' } });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const next = loginDestination(searchParams.get('next'));
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type');
  const notice = new URLSearchParams({ notice: 'confirmation' });
  if (next !== '/portal') notice.set('next', next);
  const login = '/login?' + notice;

  if (searchParams.has('error') || searchParams.has('error_code')) return redirectTo(login);
  if (code) {
    const supabase = await supabaseServer();
    const flowId = searchParams.get('sb_flow_id');
    const { data, error } = await supabase.auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined);
    if (error || !data.session) return redirectTo(login);
  } else if (tokenHash) {
    if (type !== 'email' && type !== 'signup' && type !== 'invite' && type !== 'magiclink') return redirectTo(login);
    const supabase = await supabaseServer();
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (error || !data.session) return redirectTo(login);
  }
  return redirectTo(next);
}
