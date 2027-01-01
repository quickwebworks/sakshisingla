import { activeAccountUser, supabaseServer } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { whatsappLink } from '@/lib/constants';
import { bookFollowup, logFood } from '@/app/client/activity-actions';

const card = 'scroll-mt-24 rounded-2xl border border-sage/30 bg-ivory p-5';
const button = 'justify-self-start rounded-full bg-forest px-4 py-2 text-white';
const links = [['packages','Package purchases'],['payments','Payments'],['food','Food diary'],['schedule','Schedule'],['support','Support']];
const notices: Record<string,string> = { invalid: 'Check the fields and try again.', failed: 'Unable to save. Please try again.',
  saved: 'Food entry saved.', booked: 'Appointment scheduled.', overlap: 'This appointment time is already booked.', past: 'Choose a future time.' };
const rupees = (paise: number) => (paise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
const displayTime = (time: string) => new Date(time).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });

export default async function AccountActivity({ clientId, activity }: { clientId?: string; activity?: string }) {
  const db = await supabaseServer();
  const user = await activeAccountUser(db);
  if (!user) return null;
  const owner = clientId ?? user.id;
  let canSchedule = false;
  if (clientId) {
    const assignment = await db.from('dietitian_clients').select('status')
      .eq('dietitian_id', user.id).eq('client_id', clientId).in('status',['active','paused']).maybeSingle();
    const profile = await db.from('profiles').select('role').eq('id', user.id).maybeSingle();
    if (!assignment.data || !['dietitian','staff'].includes(profile.data?.role)) return null;
    canSchedule = assignment.data.status === 'active';
  }
  const [payments, purchases, food, schedule] = await Promise.all([
    supabaseAdmin.from('payments').select('id,plan,amount_paise,status,created_at,razorpay_order_id,razorpay_payment_id')
      .eq('metadata->>user_id',owner).order('created_at',{ascending:false}).limit(100),
    supabaseAdmin.from('payments').select('id,plan,amount_paise,verified_at,created_at')
      .eq('metadata->>user_id',owner).eq('status','paid').order('created_at',{ascending:false}).limit(100),
    db.from('food_entries').select('id,eaten_on,meal,description').eq('client_id',owner)
      .order('eaten_on',{ascending:false}).order('created_at',{ascending:false}).limit(100),
    db.from('appointments').select('id,title,starts_at').eq('client_id',owner)
      .gte('starts_at',new Date().toISOString()).order('starts_at').limit(100),
  ]);
  return <div className="my-6 space-y-4">
    <nav aria-label="Account options" className="flex flex-wrap items-center gap-3">
      {links.map(([id,label]) => <a className="rounded-full border bg-white px-3 py-2" key={id} href={'#'+id}>{label}</a>)}
      <form action="/api/auth/logout" method="post"><button className="underline">Log out</button></form>
    </nav>
    {activity && notices[activity] && <p role="status">{notices[activity]}</p>}
    <section id="packages" className={card}><h2 className="font-display text-2xl">Package purchases</h2>
      {purchases.error ? 'Unable to load purchases.' : purchases.data.length ? purchases.data.map(p =>
        <p className="border-b py-2" key={p.id}><strong>{p.plan}</strong> · {rupees(p.amount_paise)} · {displayTime(p.verified_at || p.created_at)} IST</p>
      ) : 'No paid packages recorded.'}</section>
    <section id="payments" className={card}><h2 className="font-display text-2xl">Recent payments</h2>
      {payments.error ? 'Unable to load payments.' : payments.data.length ? payments.data.map(p =>
        <article className="border-b py-2" key={p.id}><strong>{p.plan}</strong> · {rupees(p.amount_paise)} · {p.status}
        <p>{displayTime(p.created_at)} IST · Order {p.razorpay_order_id}</p>{p.razorpay_payment_id && <p>Payment {p.razorpay_payment_id}</p>}</article>
      ) : 'No payment attempts recorded.'}</section>
    <section id="food" className={card}><h2 className="font-display text-2xl">Food diary</h2>
      {!clientId && <form action={logFood} className="my-4 grid gap-3">
        <label>Date eaten<input className="input-field" type="date" name="eaten_on" required /></label>
        <label>Meal<select className="input-field" name="meal">{['Breakfast','Lunch','Dinner','Snack'].map(m => <option key={m}>{m}</option>)}</select></label>
        <label>What did you eat?<textarea className="input-field" name="description" required maxLength={1000} /></label>
        <button className={button}>Save food entry</button></form>}
      {food.error ? 'Unable to load food history.' : food.data.length ? food.data.map(f =>
        <p className="border-b py-2" key={f.id}><strong>{f.eaten_on} · {f.meal}</strong><br/>{f.description}</p>) : 'No meals logged yet.'}</section>
    <section id="schedule" className={card}><h2 className="font-display text-2xl">Upcoming appointments</h2>
      {schedule.error ? 'Unable to load schedule.' : schedule.data.length ? schedule.data.map(s =>
        <p className="border-b py-2" key={s.id}>{displayTime(s.starts_at)} IST · {s.title}</p>) : 'No upcoming appointments.'}
      {canSchedule && <form action={bookFollowup} className="mt-4 grid gap-3">
        <input name="client" type="hidden" value={clientId}/><label>Appointment title<input className="input-field" name="title" required maxLength={120}/></label>
        <label>Date<input className="input-field" type="date" name="date" required/></label>
        <label>Time (IST)<input className="input-field" type="time" name="time" required/></label>
        <button className={button}>Schedule appointment</button></form>}</section>
    <section id="support" className={card}><h2 className="font-display text-2xl">Support contact</h2>
      <div className="mt-2 flex flex-wrap gap-5"><a className="underline" href={whatsappLink()}>WhatsApp Sakshi</a>
      <a className="underline" href="mailto:diet@sakshisingla.com">diet@sakshisingla.com</a></div></section>
  </div>;
}
