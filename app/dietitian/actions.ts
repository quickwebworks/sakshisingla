'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { dietitianAccess } from './access';
import { z } from 'zod';

async function requireActiveAssignment(db: Awaited<ReturnType<typeof dietitianAccess>>['db'], userId: string, client: string) {
  const assignment = await db.from('dietitian_clients').select('id')
    .eq('dietitian_id', userId).eq('client_id', client).eq('status', 'active').maybeSingle();
  if (assignment.error || !assignment.data) redirect('/dietitian?result=unavailable');
}

export async function saveRecommendation(form: FormData) {
  const { db, user } = await dietitianAccess();
  const parsed = z.object({
    client: z.string().uuid(), title: z.string().trim().min(1).max(100),
    description: z.string().trim().min(1).max(2000),
  }).safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect('/dietitian?result=invalid');
  const { client, title, description } = parsed.data;
  await requireActiveAssignment(db, user.id, client);
  const { error } = await db.from('recommendations').insert({
    client_id: client, created_by: user.id, title, description,
  });
  revalidatePath('/client');
  revalidatePath('/dietitian');
  redirect('/dietitian?client=' + client + '&result=' + (error ? 'failed' : 'saved'));
}


export async function recordWeight(form: FormData) {
  const { db, user } = await dietitianAccess();
  const parsed = z.object({
    client: z.string().uuid(), date: z.string().date(), weight: z.coerce.number().min(20).max(400),
  }).safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect('/dietitian?result=invalidWeight');
  const { client, date, weight } = parsed.data;
  await requireActiveAssignment(db, user.id, client);
  const { error } = await db.from('measurements').insert({
    client_id: client, measurement_date: date, weight_kg: weight,
  });
  revalidatePath('/client');
  revalidatePath('/dietitian');
  const result = error?.code === '23505' ? 'duplicate' : error ? 'measurementFailed' : 'measured';
  redirect('/dietitian?client=' + client + '&result=' + result);
}
