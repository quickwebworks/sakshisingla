import type { Metadata } from 'next';
import { clientDestination } from '@/lib/login-destination';
import SignupForm from './SignupForm';

export const metadata: Metadata = { title: 'Create a client account | Sakshi Singla' };

export default function SignupPage({ searchParams }: { searchParams: { next?: string } }) {
  const next = clientDestination(typeof searchParams.next === 'string' ? searchParams.next : null);
  return <SignupForm destination={next} />;
}
