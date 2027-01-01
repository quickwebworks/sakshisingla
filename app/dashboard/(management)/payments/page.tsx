import { pageNumber, PaymentLedger, Query, textParam } from '../shared';

export default function PaymentsPage({ searchParams }: { searchParams: Query }) {
  const q = textParam(searchParams, 'q');
  const statuses = ['created', 'paid', 'failed', 'refunded'];
  const selected = textParam(searchParams, 'status');
  const status = statuses.includes(selected) ? selected : '';
  return <section>
    <h1 className="font-display text-3xl">Payments</h1>
    <form className="my-5 flex flex-wrap items-end gap-3">
      <label className="grow text-sm">Customer email, package or Razorpay reference
        <input type="search" name="q" defaultValue={q} maxLength={160} className="input-field mt-1" />
      </label>
      <label className="text-sm">Payment status
        <select name="status" defaultValue={status} className="input-field mt-1 capitalize">
          <option value="">All statuses</option>{statuses.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>
      <button className="rounded-full bg-forest px-5 py-2.5 text-white">Search payments</button>
    </form>
    <div className="rounded-2xl border border-sage/30 bg-ivory p-4 sm:p-5">
      <PaymentLedger path="/dashboard/payments" filters={{ q, status }} query={q} status={status} page={pageNumber(searchParams)} />
    </div>
  </section>;
}
