'use client';

import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CalendarDays, Clock3, CreditCard, FileText, Wrench } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PortalShell } from '@/app/components/PortalShell';
import { useSubscriberNotifications } from '@/app/subscriber/use-subscriber-data';

type NotificationItem = { id: string; type: string; title: string; body: string; timestamp: string; read: boolean };
type Filter = 'All' | 'Advisories' | 'Transaction' | 'Reminders';

const filters: { label: Filter; type?: string }[] = [
  { label: 'All' },
  { label: 'Reminders', type: 'reminder' },
  { label: 'Transaction', type: 'transaction' },
  { label: 'Advisories', type: 'advisory' },
];

function notificationIcon(type: string, title: string) {
  if (type === 'advisory') return <Clock3 size={16} />;
  if (title === 'Installation Scheduled') return <CalendarDays size={16} />;
  if (type === 'reminder') return <Wrench size={16} />;
  if (type === 'transaction') return <CreditCard size={16} />;
  if (type === 'system') return <Clock3 size={16} />;
  if (type === 'installation' || type === 'booking') return <CalendarDays size={16} />;
  return <FileText size={16} />;
}

function notificationTone() {
  return 'bg-blue-50 text-[#2166f3]';
}

function normalizeNotificationType(type: string, title = '') {
  const normalized = type.toLowerCase();
  if (['reminder', 'installation', 'booking', 'assignment', 'task'].includes(normalized)) return 'reminder';
  if (['transaction', 'billing'].includes(normalized)) return 'transaction';
  if (['advisory', 'system', 'update', 'maintenance'].includes(normalized) || title.toLowerCase().includes('maintenance')) {
    return 'advisory';
  }
  return normalized;
}

export default function SubscriberNotificationsPage() {
  const queryClient = useQueryClient();
  const [activeFilter, setActiveFilter] = useState<Filter>('All');
  const [isMarkingRead, setIsMarkingRead] = useState(false);

  const notificationsQuery = useSubscriberNotifications();
  const isLoading = notificationsQuery.isLoading && !notificationsQuery.data;

  const notifications = useMemo(
    () =>
      (notificationsQuery.data || []).map((item) => ({
        ...item,
        type: normalizeNotificationType(item.type, item.title),
      })),
    [notificationsQuery.data],
  );

  async function markAllRead() {
    setIsMarkingRead(true);
    try {
      const response = await fetch('/api/notifications/read-all', { method: 'PUT' });
      if (response.ok) {
        queryClient.setQueryData<NotificationItem[]>(['notifications'], (items) =>
          (items || []).map((item) => ({ ...item, read: true })),
        );
      }
    } finally {
      setIsMarkingRead(false);
    }
  }

  async function markRead(item: NotificationItem) {
    if (item.read) return;
    queryClient.setQueryData<NotificationItem[]>(['notifications'], (items) =>
      (items || []).map((current) => (current.id === item.id ? { ...current, read: true } : current)),
    );
    await fetch(`/api/notifications/${item.id}/read`, { method: 'PUT' }).catch(() => undefined);
  }

  const filtered = Array.from(new Map(
    notifications
      .filter((item) => activeFilter === 'All' || item.type === filters.find((filter) => filter.label === activeFilter)?.type)
      .map((item) => [item.id, item]),
  ).values());
  const unreadCount = notifications.filter((item) => !item.read).length;
  const unreadCountFor = (filter: Filter) => filter === 'All'
    ? unreadCount
    : notifications.filter((item) => !item.read && item.type === filters.find((option) => option.label === filter)?.type).length;

   return <PortalShell role="subscriber"><div className="flex h-[calc(100svh-4rem)] flex-col overflow-hidden bg-[#f7f9fc]"><header style={{ height: 76, minHeight: 76 }} className="flex shrink-0 items-center justify-between gap-3 bg-gradient-to-r from-[#1240ad] via-[#1940a4] to-[#1d3c8e] px-4 py-3 text-white shadow-md shadow-blue-950/20 sm:px-8 lg:px-10"><div className="flex items-center gap-3"><Link href="/subscriber/my-account" aria-label="Back to home" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/15 bg-white/10 transition-colors duration-150 hover:bg-white/20"><ArrowLeft size={19} /></Link><h1 className="text-lg font-bold leading-tight sm:text-xl">Notifications</h1></div><button disabled={isMarkingRead || unreadCount === 0} onClick={markAllRead} className="rounded-xl border border-white/15 bg-white/12 px-3 py-2 text-xs font-semibold transition-colors duration-150 hover:bg-white/22 disabled:opacity-50 sm:px-3.5 sm:py-2.5 sm:text-sm">{isMarkingRead ? 'Marking...' : 'Mark all read'}</button></header><div className="shrink-0 border-b border-slate-200 bg-white px-5 sm:px-8 lg:px-10"><div className="flex gap-7 overflow-x-auto scrollbar-hidden">{filters.map(({ label }) => { const categoryUnreadCount = unreadCountFor(label); return <button key={label} onClick={() => setActiveFilter(label)} className={`flex shrink-0 items-center gap-2 border-b-2 px-0 py-5 text-sm font-semibold transition-colors duration-150 ${activeFilter === label ? 'border-[#2166f3] text-[#2166f3]' : 'border-transparent text-slate-400 hover:text-slate-600'}`}>{label}{categoryUnreadCount > 0 && <span className="rounded-full bg-blue-100 px-2 py-1 text-xs text-[#2166f3]">{categoryUnreadCount}</span>}</button>; })}</div></div><main className="scrollbar-hidden min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8 lg:px-10"><div className="mx-auto max-w-7xl">{isLoading ? <div className="grid gap-3">{[0, 1, 2].map((item) => <div key={item} className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><span className="h-10 w-10 shrink-0 animate-pulse rounded-xl bg-slate-200" /><div className="flex-1 space-y-2"><span className="block h-5 w-48 animate-pulse rounded bg-slate-200" /><span className="block h-4 w-full animate-pulse rounded bg-slate-100" /><span className="block h-3 w-28 animate-pulse rounded bg-slate-100" /></div></div>)}</div> : <><div className="grid gap-3">{filtered.map((item) =>    <article onClick={() => markRead(item)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); markRead(item); } }} role="button" tabIndex={0} className={`flex cursor-pointer items-start gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-colors duration-100 hover:bg-[#f8fafc] sm:p-5 ${!item.read ? 'border-l-2 border-l-[#2166f3]' : ''}`} key={item.id}>      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${notificationTone()}`}>{notificationIcon(item.type, item.title)}</span><div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-4"><div><h2 className="text-lg font-bold text-slate-800">{item.title}</h2><p className="mt-1 text-sm text-slate-500">{item.body}</p></div>{!item.read && <span className="rounded-full bg-blue-100 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#2166f3]">New</span>}</div><div className="mt-3"><p className="text-xs text-slate-400">{new Date(item.timestamp).toLocaleString('en-US', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</p></div></div></article>)}</div>{filtered.length === 0 && <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">No notifications in this category yet.</div>}</>}</div></main></div></PortalShell>;
}
