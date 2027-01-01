import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export const supabaseServer = async () => {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'https://placeholder.supabase.co',
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? 'placeholder-anon-key',
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (list: Array<{ name: string; value: string; options?: Record<string, unknown> }>) =>
          list.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          ),
      },
    }
  );
};

// Service-role queries bypass database policies. Check the current account state
// before using a signed-in user's identity for any account or payment operation.
export async function activeAccountUser(db: Awaited<ReturnType<typeof supabaseServer>>) {
  const { data: { user } } = await db.auth.getUser();
  if (!user) return null;
  const { data: enabled, error } = await db.rpc('account_access_enabled');
  if (error) throw new Error('Account access could not be verified.');
  return enabled === true ? user : null;
}
