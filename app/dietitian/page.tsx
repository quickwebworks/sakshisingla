import AccountActivity from '@/components/AccountActivity';
import Link from 'next/link';
import { dietitianAccess } from './access';
import { recordWeight, saveRecommendation } from './actions';

export const dynamic = 'force-dynamic';
const panel = 'rounded-2xl border border-sage/30 bg-ivory p-5';
const messages: Record<string, string> = {
  measured: 'Weight recorded.', duplicate: 'A measurement already exists for this date.',
  invalidWeight: 'Enter a valid date and weight between 20 and 400 kg.', measurementFailed: 'Unable to save measurement.',
  saved: 'Recommendation saved to the client account.', invalid: 'Enter a title and recommendation.',
  failed: 'The recommendation could not be saved.', unavailable: 'An active assignment is required.',
};

export default async function DietitianPage({ searchParams }: {
  searchParams: { client?: string; q?: string; result?: string; activity?: string };
}) {
  const { db, user, profile } = await dietitianAccess();
  const roster = await db.from('dietitian_clients')
    .select('client_id, status, profiles!dietitian_clients_client_id_fkey(full_name,email)')
    .eq('dietitian_id', user.id).order('assigned_at', { ascending: false });
  if (roster.error) throw new Error('Unable to load assigned clients.');
  const clients = roster.data.map(row => {
    const person = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return { id: row.client_id, status: row.status, name: person?.full_name || person?.email || 'Client', email: person?.email || '' };
  });
  const query = String(searchParams.q || '').trim().toLowerCase();
  const matches = clients.filter(c => (c.name + ' ' + c.email).toLowerCase().includes(query));
  const selected = clients.find(c => c.id === searchParams.client && ['active', 'paused'].includes(c.status));
  const active = clients.filter(c => c.status === 'active');
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const todayRows = active.length ? await db.from('daily_checkins').select('client_id', { count: 'exact', head: true })
    .in('client_id', active.map(c => c.id)).eq('checkin_date', today) : { count: 0, error: null };
  const checked = todayRows.error ? null : todayRows.count;
  const detail = selected ? await Promise.all([
    db.from('daily_checkins').select('checkin_date, steps, water_litres, sleep_hours').eq('client_id', selected.id).order('checkin_date', { ascending: false }).limit(7),
    db.from('measurements').select('measurement_date, weight_kg, waist_cm').eq('client_id', selected.id).order('measurement_date', { ascending: false }).limit(5),
    db.from('diet_plans').select('id, week_number, status, meal_plan_items(day_of_week, meal_type, title, sort_order)').eq('client_id', selected.id).order('created_at', { ascending: false }).limit(3),
    db.from('recommendations').select('id,title,description').eq('client_id', selected.id).eq('active', true).order('created_at', { ascending: false }).limit(10),
  ] as const) : null;

  return <main className="mx-auto max-w-6xl space-y-6 px-5 pb-16 pt-28">
    <header className="flex flex-wrap items-center justify-between gap-4"><div>
      <h1 className="font-display text-3xl">Dietitian workspace</h1><p>{profile.full_name}</p>
    </div><form action="/api/auth/logout" method="post"><button className="arrow-link">Sign out</button></form></header>
    <div className="grid gap-3 sm:grid-cols-3">{[
      ['Active clients', active.length], ['Checked in today', checked ?? 'Unavailable'],
      ['Awaiting check-in', checked === null ? 'Unavailable' : active.length - checked],
    ].map(([label, value]) => <section className={panel} key={label}><h2>{label}</h2><strong className="text-2xl">{value}</strong></section>)}</div>
    {messages[String(searchParams.result)] && <p role="status">{messages[String(searchParams.result)]}</p>}
    <section className={panel}><h2 className="font-display text-2xl">Assigned clients</h2>
      <form className="my-4 flex gap-2"><input className="input-field" name="q" defaultValue={query} aria-label="Client name or email" placeholder="Client name or email" /><button>Search</button></form>
      {matches.length ? matches.map(c => <div className="flex justify-between gap-3 border-t py-3" key={c.id}>
        {c.status === 'completed' ? <span>{c.name}</span> : <Link className="underline" href={'/dietitian?client=' + c.id + '#record'}>{c.name}</Link>}
        <span>{c.status}</span></div>) : <p>{query ? 'No matching clients.' : 'No clients assigned.'}</p>}</section>
    {selected && detail && <section id="record" className="scroll-mt-24 space-y-4">
      <h2 className="font-display text-3xl">{selected.name}</h2>
      <AccountActivity clientId={selected.id} activity={searchParams.activity} />
      <div className={panel}><h3 className="font-semibold">Recent check-ins</h3>
        {detail[0].error ? 'Unable to load check-ins.' : detail[0].data.length ? detail[0].data.map(r => <p key={r.checkin_date}>{r.checkin_date} · Steps {r.steps ?? '—'} · Water {r.water_litres ?? '—'} L · Sleep {r.sleep_hours ?? '—'} h</p>) : 'No check-ins recorded.'}</div>
      <div className={panel}><h3 className="font-semibold">Measurements</h3>
        {detail[1].error ? 'Unable to load measurements.' : detail[1].data.length ? detail[1].data.map(r => <p key={r.measurement_date}>{r.measurement_date} · Weight {r.weight_kg ?? '—'} kg · Waist {r.waist_cm ?? '—'} cm</p>) : 'No measurements recorded.'}
        {selected.status === 'active' && <form action={recordWeight} className="mt-4 flex flex-wrap items-end gap-3">
          <input name="client" type="hidden" value={selected.id} />
          <label>Date<input className="input-field" type="date" required defaultValue={today} name="date" /></label>
          <label>Weight (kg)<input className="input-field" type="number" required min="20" max="400" step="0.01" name="weight" /></label>
          <button className="rounded-full bg-forest px-5 py-2 text-white">Record weight</button>
        </form>}</div>
      <div className={panel}><h3 className="font-semibold">Recent diet plans</h3>
        {detail[2].error ? 'Unable to load plans.' : detail[2].data.length ? detail[2].data.map(p => <details key={p.id}><summary>Week {p.week_number} · {p.status}</summary>
          {p.meal_plan_items.map((m,i) => <p key={i}>Day {m.day_of_week + 1} · {m.meal_type} · {m.title}</p>)}</details>) : 'No plans recorded.'}</div>
      <div className={panel}><h3 className="font-semibold">Client recommendations</h3>
        {detail[3].error ? 'Unable to load recommendations.' : detail[3].data.length ? detail[3].data.map(r => <article key={r.id} className="my-3"><strong>{r.title}</strong><p>{r.description}</p></article>) : 'No active recommendations.'}
        {selected.status === 'active' && <form action={saveRecommendation} className="mt-5 grid gap-3">
          <input type="hidden" name="client" value={selected.id} />
          <label>Title<input required maxLength={100} className="input-field" name="title" /></label>
          <label>Instructions for the client<textarea required maxLength={2000} className="input-field" name="description" /></label>
          <button className="justify-self-start rounded-full bg-forest px-5 py-2 text-white">Save recommendation</button>
        </form>}</div></section>}
  </main>;
}
