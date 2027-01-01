'use server';

import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireSuperAdmin } from '../../shared';

export async function setAccountAccess(form: FormData) {
  const admin = await requireSuperAdmin();
  const parsed = z.object({ id: z.string().uuid(), access: z.enum(['enable', 'disable']) })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) notFound();
  const { id, access } = parsed.data;
  const path = '/dashboard/users/' + id;

  const account = await supabaseAdmin.from('admin_registered_users').select('email,active').eq('id', id).maybeSingle();
  if (account.error) redirect(path + '?notice=failed');
  if (!account.data) notFound();
  if (account.data.email?.toLowerCase() === admin.sub.toLowerCase()) redirect(path + '?notice=protected');

  const enable = access === 'enable';
  if (enable !== account.data.active) {
    // Supabase Auth uses a duration for bans and "none" to restore access.
    const result = await supabaseAdmin.auth.admin.updateUserById(id, { ban_duration: enable ? 'none' : '876000h' });
    if (result.error) redirect(path + '?notice=failed');
  }
  revalidatePath('/dashboard/users');
  revalidatePath(path);
  redirect(path + '?notice=' + (enable ? 'enabled' : 'disabled'));
}
