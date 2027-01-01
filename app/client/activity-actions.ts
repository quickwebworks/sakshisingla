'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { activeAccountUser, supabaseServer } from '@/lib/supabase/server';
import { dietitianAccess } from '@/app/dietitian/access';

export async function logFood(form: FormData) {
  const db = await supabaseServer();
  const user = await activeAccountUser(db);
  if (!user) redirect('/login');
  const entry = z.object({
    eaten_on: z.string().date(), meal: z.enum(['Breakfast','Lunch','Dinner','Snack']),
    description: z.string().trim().min(1).max(1000),
  }).safeParse(Object.fromEntries(form));
  if (!entry.success) redirect('/client?activity=invalid#food');
  const { error } = await db.from('food_entries').insert({ ...entry.data, client_id: user.id });
  revalidatePath('/client');
  redirect('/client?activity=' + (error ? 'failed' : 'saved') + '#food');
}

export async function bookFollowup(form: FormData) {
  const { db, user } = await dietitianAccess();
  const parsed = z.object({
    client: z.string().uuid(), date: z.string().date(), time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    title: z.string().trim().min(1).max(120),
  }).safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect('/dietitian?activity=invalid');
  const { client, date, time, title } = parsed.data;
  const target = '/dietitian?client=' + client + '&activity=';
  const starts = new Date(date + 'T' + time + ':00+05:30');
  if (starts.getTime() <= Date.now()) redirect(target + 'past#schedule');
  const { error } = await db.from('appointments').insert({
    client_id: client, dietitian_id: user.id, starts_at: starts.toISOString(), title,
  });
  revalidatePath('/client');
  redirect(target + (error?.code === '23505' ? 'overlap' : error ? 'failed' : 'booked') + '#schedule');
}
