import Link from 'next/link';
import type { ReactNode } from 'react';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Super admin | Sakshi Singla', robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <main className="min-h-screen bg-warm-white px-4 py-6 text-forest-deep sm:px-8">
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-sage/40 pb-4">
        <div><p className="font-display text-xl">Sakshi Singla</p><span className="text-xs">Super admin</span></div>
        <nav aria-label="Super admin" className="flex flex-wrap items-center gap-4 text-sm font-medium">
          <Link href="/dashboard/users" className="underline">Registered users</Link>
          <Link href="/dashboard/payments" className="underline">Payments</Link>
          <Link href="/dashboard" className="underline">Overview</Link>
          <form action="/api/auth/logout" method="post"><button className="rounded-full border border-sage px-4 py-2">Sign out</button></form>
        </nav>
      </header>
      <div className="py-7">{children}</div>
    </div>
  </main>;
}
