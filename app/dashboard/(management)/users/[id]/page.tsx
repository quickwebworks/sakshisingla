import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { AccountStatus, dateTime, Pager, PAGE_SIZE, pageNumber, PaymentLedger, Query, requireSuperAdmin, textParam } from '../../shared';
import { setAccountAccess } from './actions';

async function Activity({ id, page }: { id: string; page: number }) {
  const start = (page - 1) * PAGE_SIZE;
  const result = await supabaseAdmin.from('admin_user_activity').select('event_key,occurred_at,event,detail', { count: 'exact' })
    .eq('account_id', id).order('occurred_at', { ascending: false }).order('event_key', { ascending: false })
    .range(start, start + PAGE_SIZE - 1);
  if (result.error) return <p role="alert">Activity could not be loaded.</p>;
  return <>
    {result.data.length ? <ol className="divide-y divide-sage/30">
      {result.data.map(row => <li key={row.event_key} className="flex flex-wrap items-baseline justify-between gap-x-6 py-3">
        <span><strong>{row.event}</strong>{row.detail && ' · ' + row.detail}</span>
        <time dateTime={row.occurred_at} className="text-sm">{dateTime(row.occurred_at)}</time>
      </li>)}
    </ol> : <p>No activity on this page.</p>}
    <Pager path={'/dashboard/users/' + id} filters={{ view: 'activity' }} page={page} total={result.count ?? 0} />
  </>;
}

export default async function AccountPage({ params, searchParams }: { params: { id: string }; searchParams: Query }) {
  const admin = await requireSuperAdmin();
  if (!z.string().uuid().safeParse(params.id).success) notFound();
  const { id } = params;
  const account = await supabaseAdmin.from('admin_registered_users').select(
    'id,full_name,email,phone,role,active,created_at,confirmed_at,last_sign_in_at',
  ).eq('id', id).maybeSingle();
  if (account.error) return <p role="alert">This account could not be loaded.</p>;
  if (!account.data) notFound();

  const user = account.data;
  const path = '/dashboard/users/' + id;
  const page = pageNumber(searchParams);
  const payments = textParam(searchParams, 'view') === 'payments';
  const notices: Record<string,string> = {
    enabled: 'Account access restored.', disabled: 'Account deactivated.',
    protected: 'The current super admin account is protected.', failed: 'Access could not be updated. Check the account status and try again.',
  };
  const code = textParam(searchParams, 'notice');
  const notice = Object.hasOwn(notices, code) ? notices[code] : undefined;
  return <article className="space-y-5">
    <Link className="text-sm underline" href="/dashboard/users">Back to registered users</Link>
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div><h1 className="break-words font-display text-3xl">{user.full_name || user.email || 'Registered account'}</h1>
        <p className="break-all">{user.email} {user.phone}</p></div>
      <AccountStatus active={user.active} />
    </header>
    <div className="rounded-2xl border border-sage/30 bg-ivory p-5">
      <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
        {[['Role', user.role], ['Registered', dateTime(user.created_at)], ['Confirmed', user.confirmed_at ? dateTime(user.confirmed_at) : 'Pending'],
          ['Last sign-in', dateTime(user.last_sign_in_at)]].map(([label, value]) =>
          <div key={label}><dt className="font-medium">{label}</dt><dd>{value}</dd></div>)}
      </dl>
      {user.email?.toLowerCase() !== admin.sub.toLowerCase() && <details key={String(user.active)} className="mt-5">
        <summary className="cursor-pointer font-medium underline">{user.active ? 'Deactivate account' : 'Reactivate account'}</summary>
        <form action={setAccountAccess} className="mt-3 grid justify-items-start gap-3">
          <input type="hidden" name="id" value={id} /><input type="hidden" name="access" value={user.active ? 'disable' : 'enable'} />
          <p className="text-sm">{user.active ? 'This user will lose access to their account and checkout.' : 'This user will be able to sign in again.'}</p>
          <button className="rounded-full bg-forest px-5 py-2 text-sm text-white">{user.active ? 'Confirm deactivation' : 'Confirm reactivation'}</button>
        </form>
      </details>}
      {notice && <p role="status" className="mt-3">{notice}</p>}
    </div>
    <nav aria-label="User history" className="flex gap-4">
      <Link href={path} aria-current={!payments ? 'page' : undefined} className={payments ? 'underline' : 'font-semibold'}>Activity history</Link>
      <Link href={path + '?view=payments'} aria-current={payments ? 'page' : undefined} className={payments ? 'font-semibold' : 'underline'}>Package payments</Link>
    </nav>
    <section className="rounded-2xl border border-sage/30 bg-ivory p-5">
      {payments ? <PaymentLedger accountId={id} path={path} filters={{ view: 'payments' }} page={page} /> : <Activity id={id} page={page} />}
    </section>
  </article>;
}
