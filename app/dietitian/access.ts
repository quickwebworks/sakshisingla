import { redirect } from 'next/navigation';
import { activeAccountUser, supabaseServer } from '@/lib/supabase/server';

export async function dietitianAccess() {
  const db = await supabaseServer();
  const user = await activeAccountUser(db);
  if (!user) redirect('/login');
  const profile = await db.from('profiles').select('role, full_name').eq('id', user.id).single();
  if (profile.error) throw new Error('Unable to load your account.');
  if (!['dietitian', 'staff'].includes(profile.data.role)) redirect('/client');
  return { db, user, profile: profile.data };
}
