import { redirect } from 'next/navigation';
import { activeAccountUser, supabaseServer } from '@/lib/supabase/server';
import Checkout from './Checkout';

export default async function CheckoutPage({ params }: { params: { plan: string } }) {
  const supabase = await supabaseServer();
  const user = await activeAccountUser(supabase);
  if (!user?.email) redirect('/login?next=' + encodeURIComponent('/checkout/' + params.plan));
  return <Checkout email={user.email} />;
}
