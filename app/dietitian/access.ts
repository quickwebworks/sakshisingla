import { redirect } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';

export async function dietitianAccess() {
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect('/login');
  const profile = await db.from('profiles').select('role, full_name').eq('id', user.id).single();
  if (profile.error) throw new Error('Unable to load your account.');
  if (!['dietitian', 'staff'].includes(profile.data.role)) redirect('/client');
  return { db, user, profile: profile.data };
}
