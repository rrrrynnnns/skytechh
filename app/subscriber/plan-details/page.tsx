'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { PortalShell } from '@/app/components/PortalShell';
import { useSubscriberAccount } from '@/app/subscriber/use-subscriber-data';

export default function PlanDetailsPage() {
  const { data: account, isLoading } = useSubscriberAccount();

  const details = [
    { label: 'Your current plan', value: account?.planName || '' },
    { label: 'Cut-off date', value: account ? `Every ${account.cutoffDay || 9}th of the month` : '', note: 'The cut-off date is the last day of your billing cycle.' },
    { label: 'Bill due date', value: 'Last day of every month' },
    { label: 'Monthly fee', value: account ? `₱${account.monthlyPrice.toLocaleString()}.00 per month` : '' },
  ];

  return <PortalShell role="subscriber"><div className="flex h-[calc(100svh-4rem)] flex-col overflow-hidden bg-[#f7f9fc]"><header style={{ height: 76, minHeight: 76 }} className="flex shrink-0 items-center gap-3 bg-gradient-to-r from-[#1240ad] via-[#1940a4] to-[#1d3c8e] px-4 py-3 text-white shadow-md shadow-blue-950/20 sm:px-8 lg:px-10"><Link href="/subscriber/my-account" aria-label="Back to home" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/15 bg-white/10 transition-colors duration-150 hover:bg-white/20"><ArrowLeft size={19} /></Link><h1 className="text-lg font-bold leading-tight sm:text-xl">Plan Details</h1></header><div className="scrollbar-hidden min-h-0 flex-1 overflow-y-auto px-4 py-7 sm:px-8 lg:px-10"><div className="mx-auto max-w-7xl">{details.map((detail) => <section className="mb-6" key={detail.label}><p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">{detail.label}</p><div className="rounded-2xl border border-slate-200 bg-white px-5 py-5 text-base font-bold text-[#24417e] shadow-sm sm:px-6">{isLoading && !detail.value ? <span className="block h-5 w-44 animate-pulse rounded-md bg-slate-200" /> : detail.value}</div>{detail.note && <p className="mt-2 px-1 text-sm text-slate-400">{detail.note}</p>}</section>)}</div></div></div></PortalShell>;
}
