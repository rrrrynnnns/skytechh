'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Bell, CalendarDays, CircleHelp, CreditCard, FileText, MessageSquare, Wifi, Wrench, Zap, X } from 'lucide-react';
import { PortalShell } from '@/app/components/PortalShell';
import { Badge } from '@/app/components/Badge';
import { SkyTechMark } from '@/app/components/SkyTechMark';
import { formatTicketStatus } from '@/app/lib/ticket-status';

const actions = [
  { label: 'Pay Bills', href: '/subscriber/pay-bills', Icon: CreditCard },
  { label: 'Plan Details', href: '/subscriber/plan-details', Icon: FileText },
  { label: 'My Transaction', href: '/subscriber/my-transactions', Icon: FileText },
  { label: 'Get Help', href: '/subscriber/help', Icon: CircleHelp },
];

type RequestHistoryItem = { id: string; type: string; subject: string; status: string; createdAt: string; updatedAt?: string | null; visitDate?: string | null; visitTime?: string | null; technicianName?: string | null; subscriberName?: string | null; subscriberAddress?: string | null; description?: string | null; details?: string | null };

function formatInstallationStatus(status: string) {
  const normalized = status.replace(/_/g, ' ');
  if (['Scheduled', 'In Progress', 'Installation Confirmed'].includes(normalized)) return 'Installation Confirmed';
  if (['Completed', 'Installation Completed', 'Installation Closed'].includes(normalized)) return 'Installation Closed';
  if (['Cancelled', 'Canceled', 'Installation Rescheduled'].includes(normalized)) return 'Installation Rescheduled';
  return normalized;
}

function formatMoney(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) return '₱0.00';
  return `₱${value.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function getRequestUpdateTime(request: RequestHistoryItem) {
  const updatedAt = request.updatedAt ? new Date(request.updatedAt).getTime() : Number.NaN;
  const createdAt = new Date(request.createdAt).getTime();
  return Number.isNaN(updatedAt) ? createdAt : updatedAt;
}

export default function SubscriberAccount() {
  const [account, setAccount] = useState<{ id: string; name: string; contact: string; planName: string; speedMbps: number; monthlyPrice: number } | null>(null);
  const [greeting] = useState(() => {
    const hour = new Date().getHours();
    return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  });
  const [transactions, setTransactions] = useState<Array<{ id: string; amount: number; dueDate: string; billingPeriod: string; status: string }>>([]);
  const [requests, setRequests] = useState<RequestHistoryItem[]>([]);
  const [selectedRequest, setSelectedRequest] = useState<RequestHistoryItem | null>(null);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);

  useEffect(() => {
    fetch('/api/account').then((response) => response.json()).then((result) => {
      if (result.data) setAccount(result.data);
    }).catch(() => undefined);

    fetch('/api/notifications', { cache: 'no-store' }).then((response) => response.json()).then((result) => {
      if (Array.isArray(result.data)) setUnreadNotificationCount(result.data.filter((item: { read?: boolean }) => !item.read).length);
    }).catch(() => undefined);

    fetch('/api/bills')
      .then((response) => response.json())
      .then((result) => {
        if (Array.isArray(result.data)) {
          setTransactions(
            result.data
              .map((bill: { id?: string; amount?: number; dueDate?: string | null; billingPeriod?: string; status?: string }) => ({
                id: String(bill.id || 'bill'),
                amount: Number(bill.amount || 0),
                dueDate: bill.dueDate || '',
                billingPeriod: bill.billingPeriod || '',
                status: bill.status || 'Unpaid',
              }))
              .sort((a: { dueDate: string }, b: { dueDate: string }) => new Date(b.dueDate).getTime() - new Date(a.dueDate).getTime()),
          );
        }
      })
      .catch(() => undefined);

    const loadRequests = () => Promise.all([
      fetch('/api/tickets', { cache: 'no-store' }),
      fetch('/api/installations', { cache: 'no-store' }),
    ])
      .then(async ([ticketResponse, installationResponse]) => {
        const ticketsResult = ticketResponse.ok ? await ticketResponse.json() : { data: [] };
        const installationsResult = installationResponse.ok ? await installationResponse.json() : { data: [] };
        const tickets = Array.isArray(ticketsResult.data)
          ? ticketsResult.data.map((ticket: RequestHistoryItem & { technician?: { name?: string | null } | null; subscriber?: { name?: string | null; address?: string | null } | null }) => ({
              ...ticket,
            type: 'Repair',
            status: formatTicketStatus(ticket.status),
              createdAt: ticket.createdAt || new Date().toISOString(),
              technicianName: ticket.technician?.name || null,
              subscriberName: ticket.subscriber?.name || null,
              subscriberAddress: ticket.subscriber?.address || null,
            }))
          : [];
        const installations = Array.isArray(installationsResult.data)
          ? installationsResult.data.map((installation: { id: string; date: string; time: string; type: string; status: string; address?: string | null; notes?: string | null; technician?: { name?: string | null } | null; subscriber?: { name?: string | null; address?: string | null } | null }) => ({
              id: installation.id,
              type: 'Installation',
              subject: installation.type,
              status: formatInstallationStatus(installation.status),
              createdAt: installation.date,
              visitDate: installation.date,
              visitTime: installation.time,
              technicianName: installation.technician?.name || null,
              subscriberName: installation.subscriber?.name || null,
              subscriberAddress: installation.subscriber?.address || installation.address || null,
              details: installation.notes || null,
            }))
          : [];
        setRequests(
          [...tickets, ...installations].sort((a: RequestHistoryItem, b: RequestHistoryItem) => {
            return getRequestUpdateTime(b) - getRequestUpdateTime(a);
          }),
        );
      })
      .catch(() => undefined);
    loadRequests();
    window.addEventListener('focus', loadRequests);
    return () => window.removeEventListener('focus', loadRequests);
  }, []);

  const fullName = account?.name || 'Loading account...';
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const displayName = parts.length >= 2 ? `${parts[0]} ${parts[parts.length - 1]}` : fullName;
  const firstName = parts[0] || 'Loading';
  const subscriberId = account?.id || 'Loading...';
  const price = account?.monthlyPrice != null ? formatMoney(account.monthlyPrice) : '';
  const visibleTransactions = transactions.slice(0, 3);
  const showAllTransactions = transactions.length > 3;
  const billStatus = transactions[0]?.status === 'Pending_Confirmation' ? 'Pending' : transactions[0]?.status || 'Unpaid';

  function formatBillingCycleParts(value?: string, fallback?: string) {
    if (!value || !/^\d{4}-\d{2}$/.test(value)) {
      if (!fallback) return { start: '', end: '' };
      const fallbackDate = new Date(fallback);
      return Number.isNaN(fallbackDate.getTime())
        ? { start: '', end: '' }
        : { start: fallbackDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }), end: '' };
    }
    const [year, month] = value.split('-').map(Number);
    if (!year || !month || month < 1 || month > 12) return { start: '', end: '' };
    const start = new Date(year, month - 1, 10);
    const end = new Date(year, month, 9);
    return {
      start: start.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      end: end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    };
  }

  function formatRequestVisitDateTime(request: RequestHistoryItem) {
    if (!request.visitDate && !request.visitTime) return 'Not scheduled yet';
    if (!request.visitDate) return 'Not scheduled yet';
    const date = new Date(`${request.visitDate.slice(0, 10)}T00:00:00`);
    if (Number.isNaN(date.getTime())) return 'Not scheduled yet';
    return [date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }), request.visitTime].filter(Boolean).join(', ');
  }

  function formatRequestCardDate(request: RequestHistoryItem) {
    if (!request.visitDate) return 'Not scheduled yet';
    const date = new Date(`${request.visitDate.slice(0, 10)}T00:00:00`);
    if (Number.isNaN(date.getTime())) return 'Not scheduled yet';
    return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  }

  const latestInstallation = requests.find((request) => request.type === 'Installation');
  const latestRepair = requests.find((request) => request.type !== 'Installation');
  const prioritizedRequests = Array.from(
    new Map(
      [latestInstallation, latestRepair, ...requests]
        .filter((request): request is RequestHistoryItem => Boolean(request))
        .map((request) => [`${request.type}-${request.id}`, request]),
    ).values(),
  );
  const requiredRequests = [latestInstallation, latestRepair]
    .filter((request): request is RequestHistoryItem => Boolean(request));
  const requiredKeys = new Set(requiredRequests.map((request) => `${request.type}-${request.id}`));
  const additionalRequests = prioritizedRequests
    .filter((request) => !requiredKeys.has(`${request.type}-${request.id}`))
    .sort((a, b) => getRequestUpdateTime(b) - getRequestUpdateTime(a))
    .slice(0, Math.max(0, 3 - requiredRequests.length));
  const visibleRequests = [...requiredRequests, ...additionalRequests]
    .sort((a, b) => getRequestUpdateTime(b) - getRequestUpdateTime(a));
  const showAllRequests = requests.length >= 3;

  return <PortalShell role="subscriber">
    <div className="w-full bg-[#2447b6] px-4 pb-7 pt-7 text-white sm:px-8 lg:px-10">
      <div className="mx-auto w-full max-w-7xl">
        <div className="mb-6 flex items-center justify-between gap-2"><div className="flex min-w-0 items-center gap-3"><span className="grid h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#4770d6] text-lg font-bold">{firstName.slice(0, 2).toUpperCase()}</span><div className="min-w-0"><p className="text-sm text-blue-100">{greeting || 'Hello'}</p><h1 className="text-xl font-bold">{firstName}</h1></div></div><div className="flex shrink-0 items-center gap-2"><Link href="/subscriber/notifications" aria-label="Notifications" className="relative rounded-2xl bg-[#4770d6] p-3"><Bell size={20} />{unreadNotificationCount > 0 && <span className="absolute right-1 top-0 grid h-4 min-w-4 items-center justify-center rounded-full bg-[#ff3b50] px-1 text-[9px] font-bold">{unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}</span>}</Link><Link href="/shared/my-tasks" className="flex items-center gap-2 rounded-2xl bg-[#4770d6] px-4 py-3 text-sm font-semibold"><MessageSquare size={16} />Help</Link></div></div>
        <section className="overflow-hidden rounded-3xl bg-white text-slate-950 shadow-sm"><div className="flex items-center justify-between border-b border-slate-100 px-4 py-5 sm:px-6"><SkyTechMark compact /><Badge value={billStatus} /></div><div className="flex items-end justify-between gap-4 px-4 py-6 sm:px-6"><div><h2 className="text-xl font-bold">{displayName}</h2><p className="mt-1 text-sm text-slate-400">{subscriberId}</p></div><div className="text-right">        <p className="text-2xl font-bold text-[#2447b6]">{billStatus === 'Paid' ? 'All set!' : price}</p><p className="text-xs text-slate-400">Amount to pay</p></div></div><div className="grid grid-cols-3 border-t border-slate-100 bg-[#f8faff] py-5"><div className="flex flex-col items-center justify-center gap-2 border-r border-slate-200"><div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-[#2166f3]"><Wifi size={20} /></div><strong className="text-base font-bold text-slate-900">{account ? 'Unli' : 'Loading'}</strong><span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Data</span></div><div className="flex flex-col items-center justify-center gap-2 border-r border-slate-200"><div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-[#2166f3]"><Zap size={20} /></div><strong className="text-base font-bold text-slate-900">{account?.speedMbps || ''} Mbps</strong><span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Speed</span></div><div className="flex flex-col items-center justify-center gap-2"><div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-[#2166f3]"><CreditCard size={20} /></div><strong className="text-base font-bold text-slate-900">{price}</strong><span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Monthly</span></div></div></section>
      </div>
    </div>
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8 lg:px-10">
      <h2 className="text-lg font-bold">How Can We Help You?</h2>
      <div className="mt-4 grid grid-cols-4 gap-2 sm:gap-4">
        {actions.map(({ label, href, Icon }) => <Link href={href} className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-1 py-3 text-center shadow-sm sm:min-h-32 sm:gap-4 sm:p-5" key={label}><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-[#2166f3] sm:h-12 sm:w-12"><Icon size={20} /></span><span className="text-[10px] font-semibold sm:text-xs">{label}</span></Link>)}
      </div>

      <div className="mt-7 flex items-center justify-between gap-4">
        <h2 className="text-lg font-bold">My Transaction History</h2>
        {showAllTransactions ? <Link href="/subscriber/my-transactions" className="text-sm font-semibold text-[#2447b6]">View all</Link> : null}
      </div>
      <div className="mt-4 space-y-3">
        {visibleTransactions.length ? visibleTransactions.map((transaction) => {
          const cycle = formatBillingCycleParts(transaction.billingPeriod, transaction.dueDate);
          return <Link href={`/subscriber/my-transactions?bill=${encodeURIComponent(transaction.id)}`} key={transaction.id} className="block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-[#2f68e6] hover:shadow-md">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <span className="relative inline-block text-[#2447b6]"><FileText size={35} /><span className={`absolute -bottom-1 -right-1 text-[11px] font-extrabold leading-none ${transaction.status === 'Paid' ? 'text-emerald-600' : 'text-amber-500'}`}>₱</span></span>
                <div>
                  <p className="text-xs text-slate-400">{transaction.status === 'Paid' ? 'Amount paid' : 'Amount to Pay'}</p>
                  <p className="mt-1 text-2xl font-bold text-[#2447b6]">{formatMoney(transaction.amount)}</p>
                </div>
              </div>
              <div className="text-left text-xs leading-4 text-slate-400 sm:text-right sm:text-sm sm:leading-5">
                <p className="sm:hidden">{cycle.start}{cycle.end ? ' to' : ''}</p>
                {cycle.end ? <p className="sm:hidden">{cycle.end}</p> : null}
                <p className="hidden sm:block">{cycle.start}{cycle.end ? ` to ${cycle.end}` : ''}</p>
              </div>
            </div>
          </Link>;
        }) : <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500">No transactions yet.</div>}
      </div>

      <div className="mt-7 flex items-center justify-between gap-4">
        <h2 className="text-lg font-bold">My Request History</h2>
        {showAllRequests ? <Link href="/subscriber/my-tickets" className="text-sm font-semibold text-[#2447b6]">View all</Link> : null}
      </div>
      <div className="mt-4 grid gap-3">{visibleRequests.length ? visibleRequests.map((request) => (
        <button
          type="button"
          onClick={() => setSelectedRequest(request)}
          className="flex min-w-0 items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-colors duration-100 hover:bg-[#f8fafc] sm:gap-4 sm:p-5"
          key={`${request.type}-${request.id}`}
        >
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#2166f3] sm:h-11 sm:w-11">
              {request.type === 'Installation' ? <CalendarDays size={19} /> : <Wrench size={19} />}
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold text-slate-800 sm:text-xl">{request.id}</h2>
              <p className="mt-1 text-sm leading-tight text-slate-600 sm:leading-normal">{formatRequestCardDate(request)}</p>
            </div>
          </div>
          <Badge
            value={formatTicketStatus(request.status)}
            compact={request.type === 'Installation'}
            className="max-w-[7.5rem] shrink-0 justify-center whitespace-normal break-words px-2 text-center text-[10px] leading-3 sm:max-w-none sm:whitespace-nowrap sm:px-2.5 sm:text-xs sm:leading-normal"
          />
        </button>
      )) : <div className="flex min-h-32 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white p-5 text-sm text-slate-500">No request yet.</div>}</div>
    </div>
    {selectedRequest ? <div className="fixed inset-0 z-50 bg-slate-950/30" onMouseDown={() => setSelectedRequest(null)}>
      <section className="absolute inset-y-0 right-0 w-full max-w-245 overflow-y-auto bg-[#edf3ff] shadow-2xl" onMouseDown={(event) => event.stopPropagation()}>
        <div className="flex min-h-full flex-col">
          <div className="flex items-center justify-between bg-[#2447b6] px-5 py-6 text-white sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/15">{selectedRequest.type === 'Installation' ? <CalendarDays size={18} /> : <Wrench size={18} />}</span>
              <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-widest text-blue-100">Status</p><p className="truncate text-xl font-bold">{formatTicketStatus(selectedRequest.status)}</p></div>
            </div>
            <button aria-label="Close request details" onClick={() => setSelectedRequest(null)} className="rounded-full bg-white/15 p-2"><X size={20} /></button>
          </div>
          <div className="flex-1 space-y-4 bg-[#eef4fb] p-4 pb-20 sm:p-6">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-2xs">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Work order number</p>
              <span className="rounded-lg bg-blue-50 px-3 py-1 font-mono text-sm font-bold text-[#2166f3]">
                #{selectedRequest.id}
              </span>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-50 text-[#2166f3]">
                  <CalendarDays size={16} />
                </span>
                <h3 className="text-base font-bold text-slate-900">Work order details</h3>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Technician visit date &amp; time
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {formatRequestVisitDateTime(selectedRequest)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Technician</p>
                  <p
                    className={`mt-1 text-sm font-semibold ${
                      selectedRequest.technicianName ? 'text-slate-900' : 'font-medium text-slate-400'
                    }`}
                  >
                    {selectedRequest.technicianName || 'Not assigned yet'}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-violet-50 text-violet-600">
                  <Wrench size={16} />
                </span>
                <h3 className="text-base font-bold text-slate-900">Request details</h3>
              </div>
              <div className="mt-4 space-y-3.5">
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Name</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {selectedRequest.subscriberName || displayName}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      {selectedRequest.type === 'Installation' ? 'Service Type' : 'Concern'}
                    </p>
                    <span className="mt-1 inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#2166f3]">
                      {selectedRequest.type === 'Installation' ? 'Installation' : selectedRequest.subject}
                    </span>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Service address</p>
                  <p className="mt-1 text-sm font-medium leading-relaxed text-slate-800">
                    {selectedRequest.subscriberAddress || 'No address provided'}
                  </p>
                </div>
                {selectedRequest.type !== 'Installation' && (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Description</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {selectedRequest.type.replace(/_/g, ' ')}
                    </p>
                  </div>
                )}
                {selectedRequest.type !== 'Installation' && (
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Details</p>
                    <p
                      className={`mt-1 whitespace-pre-line text-sm leading-relaxed ${
                        selectedRequest.details || selectedRequest.description
                          ? 'text-slate-700'
                          : 'font-medium text-slate-400'
                      }`}
                    >
                      {selectedRequest.details || selectedRequest.description || 'No additional details provided.'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div> : null}
  </PortalShell>;
}
