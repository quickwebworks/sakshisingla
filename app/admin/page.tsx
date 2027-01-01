import { redirect } from 'next/navigation';
import { getAdminFromCookie } from '@/lib/jwt';
import { activeAccountUser, supabaseServer } from '@/lib/supabase/server';

export default async function AdminEntry() {
  if (await getAdminFromCookie()) redirect('/dashboard/users');
  const supabase = await supabaseServer();
  const user = await activeAccountUser(supabase);
  redirect(user ? '/portal' : '/login?next=/admin');
}
