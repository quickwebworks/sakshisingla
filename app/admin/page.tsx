import { redirect } from 'next/navigation';
import { getAdminFromCookie } from '@/lib/jwt';
import { supabaseServer } from '@/lib/supabase/server';

export default async function AdminEntry() {
  if (await getAdminFromCookie()) redirect('/dashboard');
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  redirect(user ? '/portal' : '/login?next=/admin');
}
