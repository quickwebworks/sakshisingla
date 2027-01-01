import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getAdminFromCookie } from '@/lib/jwt';
import { supabaseAdmin } from '@/lib/supabase/admin';

export const PAGE_SIZE = 25;
export type Query = Record<string, string | string[] | undefined>;

export function textParam(params: Query, name: string) {
  const value = params[name];
  return typeof value === 'string' ? value.trim().slice(0, 160) : '';
}

export function pageNumber(params: Query) {
  const page = Number(textParam(params, 'page'));
  return Number.isSafeInteger(page) && page >= 1 && page <= 1_000_000 ? page : 1;
}

export function searchPattern(term: string) {
  return '%' + term.replace(/[\\%_]/g, '\\$&') + '%';
}

export async function requireSuperAdmin() {
  const admin = await getAdminFromCookie();
  if (!admin) redirect('/admin/login');
  return admin;
}

export function dateTime(value: string | null) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric',
    hour: 'numeric', minute: '2-digit',
  }).format(new Date(value)) + ' IST';
}

export function AccountStatus({ active }: { active: boolean }) {
  return <span className={'inline-block rounded-full px-2.5 py-1 text-xs font-semibold ' +
    (active ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800')}>
    {active ? 'Active' : 'Deactivated'}
  </span>;
}

export function Pager({ path, filters, page, total }: {
  path: string; filters: Record<string, string>; page: number; total: number;
}) {
  const href = (n: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
    params.set('page', String(n));
    return path + '?' + params.toString();
  };
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  return <nav aria-label="Pagination" className="mt-5 flex flex-wrap items-center gap-5 text-sm">
    <span>{total.toLocaleString('en-IN')} {total === 1 ? 'record' : 'records'}</span>
    {page > 1 && <Link className="underline" href={href(Math.min(pages, page - 1))}>Previous</Link>}
    {page <= pages && total > 0 && <span>Page {page} of {pages}</span>}
    {page < pages && <Link className="underline" href={href(page + 1)}>Next</Link>}
  </nav>;
}

export async function PaymentLedger({ accountId, query, status, page, path, filters }: {
  accountId?: string; query?: string; status?: string; page: number; path: string; filters: Record<string, string>;
}) {
  await requireSuperAdmin();
  let request = supabaseAdmin.from('admin_payment_ledger').select(
    'id,account_id,email,plan,amount_paise,currency,status,created_at,verified_at,razorpay_order_id,razorpay_payment_id',
    { count: 'exact' },
  );
  if (accountId) request = request.eq('account_id', accountId);
  if (query) request = request.ilike('search_text', searchPattern(query));
  if (status) request = request.eq('status', status);
  const start = (page - 1) * PAGE_SIZE;
  const result = await request.order('created_at', { ascending: false }).order('id', { ascending: false })
    .range(start, start + PAGE_SIZE - 1);
  if (result.error) return <p role="alert">Payment records could not be loaded.</p>;

  return <>
    {result.data.length ? <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead><tr className="border-b text-forest">
          {!accountId && <th className="p-3">Customer</th>}
          <th className="p-3">Package and date</th><th className="p-3">Amount</th>
          <th className="p-3">Status</th><th className="p-3">Razorpay references</th>
        </tr></thead>
        <tbody>{result.data.map(row => <tr key={row.id} className="border-b align-top">
          {!accountId && <td className="p-3">{row.account_id
            ? <Link href={'/dashboard/users/' + row.account_id} className="underline">{row.email || 'View account'}</Link>
            : row.email || 'Unlinked order'}</td>}
          <td className="p-3"><strong>{row.plan}</strong><p>{dateTime(row.created_at)}</p></td>
          <td className="whitespace-nowrap p-3">{row.currency === 'INR' ? '₹' : row.currency + ' '}
            {(row.amount_paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</td>
          <td className="p-3 capitalize">{row.status}
            {row.verified_at && <p className="mt-1 text-xs normal-case">Verified {dateTime(row.verified_at)}</p>}</td>
          <td className="p-3"><p>Order {row.razorpay_order_id}</p>
            {row.razorpay_payment_id && <p>Payment {row.razorpay_payment_id}</p>}</td>
        </tr>)}</tbody>
      </table>
    </div> : <p className="py-3">No payments match this view.</p>}
    <Pager path={path} filters={filters} total={result.count ?? 0} page={page} />
  </>;
}
