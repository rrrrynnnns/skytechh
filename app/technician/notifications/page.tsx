'use client';

import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CalendarClock, CheckSquare, CircleCheckBig, ClipboardList, FileText, Info } from 'lucide-react';
import { useState } from 'react';
import { PortalShell } from '@/app/components/PortalShell';
import { useTechnicianNotifications } from '@/app/technician/use-technician-data';

type NotificationItem = { id: string; type: string; title: string; body: string; timestamp: string; read: boolean };
type Filter = 'All' | 'Assignments' | 'Updates' | 'Advisories';

const filters: Filter[] = ['All', 'Assignments', 'Updates', 'Advisories'];

function notificationIcon(type: string, title: string) {
  if (type === 'system' || type === 'maintenance' || title.toLowerCase().includes('maintenance')) return <Info size={16} />;
  if (title === 'Schedule Updated') return <CalendarClock size={16} />;
  if (title === 'New Task Assigned') return <ClipboardList size={16} />;
  if (title === 'Task Completed') return <CircleCheckBig size={16} />;
  if (type === 'update' || type === 'task') return <CheckSquare size={16} />;
  return <FileText size={16} />;
}

function notificationTone(type: string, title: string) {
  if (type === 'system' || type === 'maintenance' || title.toLowerCase().includes('maintenance')) return 'bg-violet-50 text-violet-500';
  if (title === 'Schedule Updated') return 'bg-amber-50 text-amber-500';
  if (type === 'update' || type === 'task') return 'bg-emerald-50 text-emerald-500';
  return 'bg-blue-50 text-blue-500';
}

function notificationCategory(item: NotificationItem): Exclude<Filter, 'All'> {
  if (item.type === 'system' || item.type === 'maintenance' || item.title.toLowerCase().includes('maintenance')) {
    return 'Advisories';
  }
  if (item.title === 'Schedule Updated') return 'Assignments';
  if (['assignment', 'installation', 'booking'].includes(item.type)) return 'Assignments';
  if (item.type === 'task' && !/complete|closed|resolved/i.test(`${item.title} ${item.body}`)) return 'Assignments';
  return 'Updates';
}

export default function TechnicianNotificationsPage() {
  const queryClient = useQueryClient();
  const [activeFilter, setActiveFilter] = useState<Filter>('All');
  const [isMarkingRead, setIsMarkingRead] = useState(false);
  const [actionError, setActionError] = useState('');

  const notificationsQuery = useTechnicianNotifications();
  const notifications: NotificationItem[] = notificationsQuery.data ?? [];
  const isLoading = notificationsQuery.isLoading && !notificationsQuery.data;
  const error = actionError || (notificationsQuery.error ? 'Notifications could not be loaded. Please try again.' : '');

  async function markAllRead() {
    setIsMarkingRead(true);
    setActionError('');
    try {
      const response = await fetch('/api/notifications/read-all', { method: 'PUT' });
      if (!response.ok) throw new Error('Unable to mark notifications as read.');
      queryClient.setQueryData<NotificationItem[]>(['notifications'], (items) =>
        (items || []).map((item) => ({ ...item, read: true })),
      );
    } catch {
      setActionError('Notifications could not be marked as read.');
    } finally {
      setIsMarkingRead(false);
    }
  }

  async function markRead(item: NotificationItem) {
    if (item.read) return;
    setActionError('');
    queryClient.setQueryData<NotificationItem[]>(['notifications'], (items) =>
      (items || []).map((current) => (current.id === item.id ? { ...current, read: true } : current)),
    );
    try {
      const response = await fetch(`/api/notifications/${item.id}/read`, { method: 'PUT' });
      if (!response.ok) throw new Error('Unable to mark notification as read.');
    } catch {
      queryClient.setQueryData<NotificationItem[]>(['notifications'], (items) =>
        (items || []).map((current) => (current.id === item.id ? { ...current, read: false } : current)),
      );
      setActionError('The notification could not be marked as read.');
    }
  }

  const filtered = notifications.filter((item) => activeFilter === 'All' || notificationCategory(item) === activeFilter);
  const unreadCount = notifications.filter((item) => !item.read).length;
  const assignmentUnreadCount = notifications.filter((item) => !item.read && notificationCategory(item) === 'Assignments').length;
  const advisoryUnreadCount = notifications.filter((item) => !item.read && notificationCategory(item) === 'Advisories').length;

  return (
    <PortalShell role="technician">
      <div className="flex h-[calc(100svh-4rem)] flex-col overflow-hidden bg-[#f7f9fc]">
        <header style={{ height: 76, minHeight: 76 }} className="flex shrink-0 items-center justify-between gap-3 bg-gradient-to-r from-[#1240ad] via-[#1940a4] to-[#1d3c8e] px-4 py-3 text-white shadow-md shadow-blue-950/20 sm:px-8 lg:px-10">
          <div className="flex items-center gap-3">
            <Link href="/technician/my-tasks" aria-label="Back to home" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/15 bg-white/10 transition-colors duration-150 hover:bg-white/20"><ArrowLeft size={19} /></Link>
            <h1 className="text-lg font-bold leading-tight sm:text-xl">Notifications</h1>
          </div>
          <button disabled={isMarkingRead || unreadCount === 0} onClick={markAllRead} className="rounded-xl border border-white/15 bg-white/12 px-3 py-2 text-xs font-semibold transition-colors duration-150 hover:bg-white/22 disabled:opacity-50 sm:px-3.5 sm:py-2.5 sm:text-sm">{isMarkingRead ? 'Marking...' : 'Mark all read'}</button>
        </header>

        <div className="shrink-0 border-b border-slate-200 bg-white px-5 sm:px-8 lg:px-10">
          <div className="flex gap-7 overflow-x-auto scrollbar-hidden">
            {filters.map((label) => (
              <button key={label} onClick={() => setActiveFilter(label)} className={`flex shrink-0 items-center gap-2 border-b-2 px-0 py-5 text-sm font-semibold transition-colors duration-150 ${activeFilter === label ? 'border-[#2166f3] text-[#2166f3]' : 'border-transparent text-slate-400 hover:text-slate-600'}`}>
                {label}
                {label === 'All' && unreadCount > 0 && <span className="rounded-full bg-blue-100 px-2 py-1 text-xs text-[#2166f3]">{unreadCount}</span>}
                {label === 'Assignments' && assignmentUnreadCount > 0 && <span className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-500">{assignmentUnreadCount}</span>}
                {label === 'Advisories' && advisoryUnreadCount > 0 && <span className="rounded-full bg-blue-100 px-2 py-1 text-xs text-[#2166f3]">{advisoryUnreadCount}</span>}
              </button>
            ))}
          </div>
        </div>

        <main className="scrollbar-hidden min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-7xl">{error && <p className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}{isLoading ? (
            <div className="grid gap-3">
              {[0, 1, 2].map((item) => (
                <div key={item} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:gap-4 sm:p-4">
                  <span className="h-9 w-9 shrink-0 animate-pulse rounded-xl bg-slate-200" />
                  <div className="flex-1 space-y-2">
                    <span className="block h-4 w-44 animate-pulse rounded bg-slate-200" />
                    <span className="block h-3.5 w-full animate-pulse rounded bg-slate-100" />
                    <span className="block h-3 w-28 animate-pulse rounded bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
          <div className="grid gap-3">
            {filtered.map((item) => (
              <article key={item.id} onClick={() => markRead(item)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); markRead(item); } }} role="button" tabIndex={0} className={`flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition-colors duration-100 hover:bg-[#f8fafc] sm:gap-4 sm:p-4 ${!item.read ? 'border-l-2 border-l-[#2166f3]' : ''}`}>
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${notificationTone(item.type, item.title)}`}>{notificationIcon(item.type, item.title)}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h2 className="text-sm font-bold text-slate-800 sm:text-base">{item.title}</h2>
                      <p className="mt-1 text-xs text-slate-500 sm:text-sm">{item.body}</p>
                    </div>
                    {!item.read && <span className="rounded-full bg-blue-100 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#2166f3]">New</span>}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <p className="text-xs text-slate-400">{new Date(item.timestamp).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</p>
                  </div></div>
              </article>
            ))}
          </div>
          )}</div>
          {!isLoading && filtered.length === 0 && <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">No notifications in this category yet.</div>}
        </main>
      </div>
    </PortalShell>
  );
}
