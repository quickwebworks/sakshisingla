import Link from 'next/link';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { AccountStatus, dateTime, Pager, PAGE_SIZE, pageNumber, Query, requireSuperAdmin, searchPattern, textParam } from '../shared';

export default async function RegisteredUsers({ searchParams }: { searchParams: Query }) {
  await requireSuperAdmin();
  const q = textParam(searchParams, 'q');
  const status = textParam(searchParams, 'status');
  const page = pageNumber(searchParams);
  const start = (page - 1) * PAGE_SIZE;
  let request = supabaseAdmin.from('admin_registered_users').select(
    'id,email,phone,full_name,role,created_at,last_sign_in_at,active', { count: 'exact' },
  );
  if (q) request = request.ilike('search_text', searchPattern(q));
  if (status === 'active' || status === 'inactive') request = request.eq('active', status === 'active');
  const result = await request.order('created_at', { ascending: false }).order('id')
    .range(start, start + PAGE_SIZE - 1);

  return <section>
    <h1 className="font-display text-3xl">Registered users</h1>
    <form className="my-5 flex flex-wrap items-end gap-3">
      <label className="grow text-sm">Name, email or phone
        <input type="search" name="q" defaultValue={q} maxLength={160} className="input-field mt-1" />
      </label>
      <label className="text-sm">Account access
        <select name="status" defaultValue={status} className="input-field mt-1">
          <option value="">All accounts</option><option value="active">Active</option><option value="inactive">Deactivated</option>
        </select>
      </label>
      <button className="rounded-full bg-forest px-5 py-2.5 text-white">Search users</button>
    </form>
    <div className="rounded-2xl border border-sage/30 bg-ivory p-4 sm:p-5">
      {result.error ? <p role="alert">The user directory could not be loaded. Check the database connection and super-admin migration.</p> : <>
        {result.data.length ? <div className="overflow-x-auto"><table className="w-full text-left text-sm">
          <thead><tr className="border-b"><th className="p-3">Account</th><th className="p-3">Role</th>
            <th className="p-3">Access</th><th className="p-3">Registered</th><th className="p-3">Last sign-in</th></tr></thead>
          <tbody>{result.data.map(row => <tr key={row.id} className="border-b align-top">
            <td className="p-3"><Link className="font-medium underline" href={'/dashboard/users/' + row.id}>{row.full_name || row.email || row.phone || 'View account'}</Link>
              {row.full_name && <p>{row.email || row.phone}</p>}</td>
            <td className="p-3 capitalize">{row.role}</td><td className="p-3"><AccountStatus active={row.active} /></td>
            <td className="p-3">{dateTime(row.created_at)}</td><td className="p-3">{dateTime(row.last_sign_in_at)}</td>
          </tr>)}</tbody>
        </table></div> : <p>No registered users match this view.</p>}
        <Pager path="/dashboard/users" filters={{ q, status }} page={page} total={result.count ?? 0} />
      </>}
    </div>
  </section>;
}
