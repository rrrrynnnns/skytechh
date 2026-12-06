'use client';

import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, CalendarDays, CheckCircle2, CheckSquare, Clock3, ChevronLeft, ChevronRight, Wrench, X } from 'lucide-react';
import { useMemo, useState, useSyncExternalStore } from 'react';
import { PortalShell } from '@/app/components/PortalShell';
import { SkyTechMark } from '@/app/components/SkyTechMark';
import { formatPersonName } from '@/app/lib/name';
import {
  useTechnicianAccount,
  useTechnicianInstallations,
  useTechnicianNotifications,
  useTechnicianTickets,
} from '@/app/technician/use-technician-data';

type ScheduledTask = {
  id: string;
  name: string;
  type: string;
  isInstallation: boolean;
  time: string;
  date: string;
  status: 'Scheduled' | 'In Progress' | 'Done';
  rawStatus: string;
  requestType?: string;
  description?: string;
  details?: string;
  address?: string;
  technicianName?: string;
};

type Technician = { id: string; name: string; status: string };
type InstallationApiItem = { id: string; date: string | null; time: string | null; type: string; status: string; notes?: string | null; address?: string | null; technician?: { name?: string | null } | null; subscriber?: { name?: string | null; address?: string | null } | null };
type TicketApiItem = { id: string; subject: string; description: string; type: string; status: string; visitDate?: string | null; visitTime?: string | null; technician?: { name?: string | null } | null; subscriber?: { name?: string | null; address?: string | null } | null };

const installationStatusOptions = [
  ['Installation_Closed', 'Installation Closed'],
  ['Installation_Rescheduled', 'Installation Rescheduled'],
] as const;
const repairStatusOptions = [
  ['Resolved', 'Repair Closed'],
  ['Closed', 'Repair Rescheduled'],
] as const;

function toDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function getTaskStatus(status: string): ScheduledTask['status'] {
  const normalized = status.replace(/_/g, ' ');
  if (normalized === 'In Progress') return 'In Progress';
  if (['Completed', 'Closed', 'Resolved', 'Installation Closed', 'Installation_Closed'].includes(normalized)) return 'Done';
  return 'Scheduled';
}

function getDisplayStatus(status: string) {
  const normalized = String(status || '').trim();
  const map: Record<string, string> = {
    Open: 'Submitted',
    Submitted: 'Submitted',
    Scheduled: 'Installation Confirmed',
    'In Progress': 'Repair Confirmed',
    In_Progress: 'Repair Confirmed',
    Completed: 'Installation Closed',
    Closed: 'Repair Rescheduled',
    Cancelled: 'Installation Rescheduled',
    Resolved: 'Repair Closed',
    'Installation Confirmed': 'Installation Confirmed',
    Installation_Confirmed: 'Installation Confirmed',
    'Installation Closed': 'Installation Closed',
    Installation_Closed: 'Installation Closed',
    'Installation Rescheduled': 'Installation Rescheduled',
    Installation_Rescheduled: 'Installation Rescheduled',
  };
  return map[normalized] || normalized.replace(/_/g, ' ');
}

function getCurrentStatusValue(task: ScheduledTask) {
  const normalized = task.rawStatus.replace(/_/g, ' ');
  if (task.isInstallation) {
    if (['Completed', 'Installation Closed'].includes(normalized)) return 'Installation_Closed';
    if (['Cancelled', 'Canceled', 'Installation Rescheduled'].includes(normalized)) return 'Installation_Rescheduled';
    return '';
  }

  if (['Resolved', 'Repair Closed'].includes(normalized)) return 'Resolved';
  if (['Closed', 'Repair Rescheduled'].includes(normalized)) return 'Closed';
  return '';
}

function isTaskClosed(task: ScheduledTask) {
  return getCurrentStatusValue(task) === (task.isInstallation ? 'Installation_Closed' : 'Resolved');
}

function getInstallationDisplayStatus(status: string) {
  const normalized = String(status || '').trim().replace(/_/g, ' ');
  if (['Scheduled', 'In Progress', 'Installation Confirmed'].includes(normalized)) return 'Installation Confirmed';
  if (['Completed', 'Installation Closed'].includes(normalized)) return 'Installation Closed';
  if (['Cancelled', 'Canceled', 'Installation Rescheduled'].includes(normalized)) return 'Installation Rescheduled';
  return normalized;
}

const statusStyles: Record<string, string> = {
  Submitted: 'border-blue-200 bg-blue-50 text-blue-600',
  Scheduled: 'border-emerald-200 bg-emerald-50 text-emerald-600',
  'In Progress': 'border-emerald-200 bg-emerald-50 text-emerald-600',
  Done: 'border-slate-200 bg-slate-50 text-slate-600',
  'Installation Confirmed': 'border-emerald-200 bg-emerald-50 text-emerald-600',
  'Installation Closed': 'border-slate-200 bg-slate-50 text-slate-600',
  'Installation Rescheduled': 'border-amber-200 bg-amber-50 text-amber-600',
  'Repair Confirmed': 'border-emerald-200 bg-emerald-50 text-emerald-600',
  'Repair Closed': 'border-slate-200 bg-slate-50 text-slate-600',
  'Repair Rescheduled': 'border-amber-200 bg-amber-50 text-amber-600',
};

function formatTaskDate(date: string) {
  return new Date(`${date.slice(0, 10)}T00:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

const subscribeNoop = () => () => {};

export default function TechnicianTasks() {
  const queryClient = useQueryClient();
  const isHydrated = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const greeting = isHydrated
    ? (() => {
        const hour = new Date().getHours();
        return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
      })()
    : 'Welcome';
  const [selectedTask, setSelectedTask] = useState<ScheduledTask | null>(null);
  const [selectedStatus, setSelectedStatus] = useState('');
  const [pendingStatus, setPendingStatus] = useState<{ value: string; label: string } | null>(null);
  const [hasStatusSelection, setHasStatusSelection] = useState(false);
  const [isSavingStatus, setIsSavingStatus] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [selectedDateOverride, setSelectedDate] = useState<string | null>(null);
  const [monthDateOverride, setMonthDate] = useState<Date | null>(null);
  const today = isHydrated ? toDateKey(new Date()) : '';
  const selectedDate = selectedDateOverride ?? today;
  const monthDate = useMemo(() => monthDateOverride ?? (isHydrated ? new Date() : null), [monthDateOverride, isHydrated]);

  const accountQuery = useTechnicianAccount();
  const installationsQuery = useTechnicianInstallations();
  const ticketsQuery = useTechnicianTickets();
  const notificationsQuery = useTechnicianNotifications();

  const technician = (accountQuery.data as Technician | undefined) ?? null;
  const isAccountLoading = accountQuery.isLoading && !technician;
  const isTasksLoading = (installationsQuery.isLoading && !installationsQuery.data) || (ticketsQuery.isLoading && !ticketsQuery.data);
  const unreadNotificationCount = useMemo(
    () => (notificationsQuery.data || []).filter((item) => !item.read).length,
    [notificationsQuery.data],
  );

  const scheduledTasks = useMemo(() => {
    const installations: ScheduledTask[] = (installationsQuery.data || []).map((item: InstallationApiItem) => ({
      id: item.id,
      name: item.subscriber?.name || 'Subscriber',
      type: item.type === 'Installation' ? 'Date' : item.type.replace(/_/g, ' '),
      isInstallation: true,
      time: item.time || 'Time not set',
      date: item.date?.slice(0, 10) || '',
      status: getTaskStatus(item.status),
      rawStatus: item.status,
      requestType: item.type.replace(/_/g, ' '),
      description: item.notes || '',
      address: item.subscriber?.address || item.address || 'No address provided',
      technicianName: item.technician?.name || 'Not assigned yet',
    }));
    const repairs: ScheduledTask[] = (ticketsQuery.data || [])
      .filter((ticket: TicketApiItem) => ticket.visitDate)
      .map((ticket: TicketApiItem) => ({
        id: ticket.id,
        name: ticket.subscriber?.name || 'Subscriber',
        type: ticket.subject || ticket.type.replace(/_/g, ' '),
        isInstallation: false,
        time: ticket.visitTime || 'Time not set',
        date: ticket.visitDate!.slice(0, 10),
        status: getTaskStatus(ticket.status),
        rawStatus: ticket.status,
        requestType: ticket.type.replace(/_/g, ' '),
        description: ticket.subject,
        details: ticket.description,
        address: ticket.subscriber?.address || 'No address provided',
        technicianName: ticket.technician?.name || 'Not assigned yet',
      }));
    return [...installations, ...repairs].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  }, [installationsQuery.data, ticketsQuery.data]);
  const selectedTasks = useMemo(() => scheduledTasks.filter((task) => task.date === selectedDate), [scheduledTasks, selectedDate]);
  const taskDates = new Set(scheduledTasks.map((task) => task.date));
  const pendingCount = scheduledTasks.filter((task) => task.status !== 'Done').length;
  const doneCount = scheduledTasks.filter((task) => task.status === 'Done').length;
  const todaysTasks = today ? scheduledTasks.filter((task) => task.date === today) : [];
  const calendarDays = useMemo(() => {
    if (!monthDate) return [];
    const year = monthDate.getFullYear();
    const month = monthDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const previousDays = new Date(year, month, 0).getDate();
    return Array.from({ length: 42 }, (_, index) => {
      const dayOffset = index - firstDay + 1;
      const date = new Date(year, month, dayOffset);
      return { day: dayOffset <= 0 ? previousDays + dayOffset : dayOffset > daysInMonth ? dayOffset - daysInMonth : dayOffset, muted: dayOffset <= 0 || dayOffset > daysInMonth, date: toDateKey(date) };
    });
  }, [monthDate]);
  const displayName = formatPersonName(technician?.name || 'Technician');
  const initials = displayName.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();

  function changeMonth(offset: number) {
    const baseDate = monthDate ?? new Date();
    const nextMonth = new Date(baseDate.getFullYear(), baseDate.getMonth() + offset, 1);
    setMonthDate(nextMonth);
    setSelectedDate(toDateKey(nextMonth));
  }

  const selectedDateLabel = selectedDate
    ? new Date(`${selectedDate}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    : '';

  function openTask(task: ScheduledTask) {
    setSelectedTask(task);
    setSelectedStatus(task.isInstallation
      ? installationStatusOptions.find(([, label]) => label === getInstallationDisplayStatus(task.rawStatus))?.[0] || ''
      : task.rawStatus === 'Open' ? 'In Progress' : task.rawStatus.replace(/_/g, ' '));
    setStatusError('');
    setHasStatusSelection(false);
  }

  function selectStatus(value: string, label: string) {
    if (value === selectedStatus) {
      setSelectedStatus(value);
      setHasStatusSelection(true);
      return;
    }
    if (label.includes('Closed') || label.includes('Rescheduled')) {
      setPendingStatus({ value, label });
      return;
    }
    setSelectedStatus(value);
    setHasStatusSelection(true);
  }

  function confirmPendingStatus() {
    if (!pendingStatus) return;
    setSelectedStatus(pendingStatus.value);
    setHasStatusSelection(true);
    setPendingStatus(null);
  }

  async function saveTaskStatus() {
    if (!selectedTask) return;
    setIsSavingStatus(true);
    setStatusError('');
    try {
      const endpoint = selectedTask.isInstallation
        ? `/api/installations/${selectedTask.id}`
        : `/api/tickets/${selectedTask.id}/status`;
      const response = await fetch(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: selectedStatus,
          ...(selectedStatus === 'Installation_Rescheduled' || selectedStatus === 'Closed'
            ? { technicianId: null, visitDate: null, visitTime: null, date: null, time: null, technicianName: null }
            : {}),
        }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        setStatusError(result?.error || 'Unable to update task status.');
        return;
      }
      await queryClient.invalidateQueries({
        queryKey: [selectedTask.isInstallation ? 'installations' : 'tickets'],
      });
      setSelectedTask(null);
    } catch {
      setStatusError('Unable to update task status.');
    } finally {
      setIsSavingStatus(false);
    }
  }

  return (
    <PortalShell role="technician">
      <div className="bg-gradient-to-r from-[#1240ad] via-[#1940a4] to-[#1d3c8e] px-5 pb-7 pt-7 text-white shadow-md shadow-blue-950/20 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-7xl">
          <div className="mb-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid h-14 w-14 place-items-center rounded-2xl border border-white/15 bg-white/12 text-lg font-bold">{isAccountLoading ? <span className="h-5 w-6 animate-pulse rounded bg-white/30" /> : initials}</span>
              <div><p className="text-sm text-blue-100">{greeting || 'Hello'}</p>{isAccountLoading ? <span className="mt-1 block h-6 w-24 animate-pulse rounded-md bg-white/25" /> : <h1 className="text-xl font-bold">{displayName.split(' ')[0]}</h1>}</div>
            </div>
            <Link href="/technician/notifications" aria-label="Notifications" className="relative rounded-2xl border border-white/15 bg-white/12 p-3 transition-colors hover:bg-white/22"><Bell size={20} />{unreadNotificationCount > 0 && <span className="absolute right-1 top-0 grid h-4 min-w-4 place-items-center rounded-full bg-[#ff3b50] px-1 text-[9px] font-bold">{unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}</span>}</Link>
          </div>
          <section className="overflow-hidden rounded-3xl bg-white text-slate-950 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-5 sm:px-6"><SkyTechMark compact />{isAccountLoading ? <span className="h-6 w-16 animate-pulse rounded-full bg-slate-200" /> : <span className={`rounded-full px-2.5 py-1 text-xs font-bold text-white ${technician?.status?.replace(/_/g, ' ') === 'On Leave' ? 'bg-amber-500' : 'bg-emerald-600'}`}>{technician?.status?.replace(/_/g, ' ') || 'Active'}</span>}</div>
            <div className="flex items-end justify-between gap-4 px-4 py-6 sm:px-6"><div>{isAccountLoading ? <><span className="block h-6 w-32 animate-pulse rounded-md bg-slate-200" /><span className="mt-2 block h-4 w-24 animate-pulse rounded bg-slate-100" /></> : <><h2 className="text-xl font-bold">{displayName}</h2><p className="mt-1 text-sm text-slate-400">{technician?.id || 'Technician account'}</p></>}</div><div className="text-right">{isTasksLoading ? <span className="ml-auto block h-7 w-10 animate-pulse rounded-md bg-slate-200" /> : <p className="text-2xl font-bold text-[#2447b6]">{todaysTasks.length}</p>}<p className="mt-1 text-xs text-slate-400">Tasks today</p></div></div>
            <div className="grid grid-cols-3 border-t border-slate-100 bg-[#f8faff] py-5">{[{ Icon: CheckSquare, value: String(doneCount), label: 'Done' }, { Icon: Clock3, value: String(pendingCount), label: 'Pending' }, { Icon: CalendarDays, value: String(scheduledTasks.length), label: 'All Task' }].map(({ Icon, value, label }) => <div className="flex flex-col items-center gap-2 border-r border-slate-200 last:border-0" key={label}><Icon size={21} className="text-[#2166f3]" />{isTasksLoading ? <span className="h-5 w-8 animate-pulse rounded bg-slate-200" /> : <strong>{value}</strong>}<span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{label}</span></div>)}</div>
          </section>
        </div>
      </div>

      <div className="mx-auto max-w-7xl bg-[#eef4fb] px-4 py-6 sm:px-8 lg:px-10">
        <h2 className="text-lg font-bold">My Task Today</h2>
        <div className="mt-4 grid gap-3">
          {isTasksLoading ? (
            [0, 1].map((item) => (
              <div key={item} className="flex min-h-[76px] w-full items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-3 shadow-sm sm:px-4">
                <div className="flex items-center gap-3">
                  <span className="h-11 w-11 animate-pulse rounded-xl bg-slate-200" />
                  <div className="space-y-2">
                    <span className="block h-4 w-32 animate-pulse rounded bg-slate-200" />
                    <span className="block h-3 w-24 animate-pulse rounded bg-slate-100" />
                  </div>
                </div>
                <span className="h-6 w-20 animate-pulse rounded-full bg-slate-200" />
              </div>
            ))
          ) : (
            <>
              {todaysTasks.map((task) => {
                const displayStatus = getDisplayStatus(task.rawStatus || task.status);
                return (
                  <button type="button" key={`${task.isInstallation ? 'installation' : 'repair'}-${task.id}`} onClick={() => openTask(task)} aria-label={`Open task for ${formatPersonName(task.name)}`} className="flex min-h-[76px] w-full items-center justify-between gap-2 overflow-hidden rounded-2xl border border-slate-200 bg-white px-3 py-3 text-left shadow-sm transition-colors hover:bg-slate-50 sm:gap-3 sm:px-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#2166f3]">{task.isInstallation ? <CalendarDays size={18} /> : <Wrench size={18} />}</span>
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-bold text-slate-900">{formatPersonName(task.name)}</h3>
                        <p className="mt-1 truncate text-xs text-slate-400">{formatTaskDate(task.date)}</p>
                      </div>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2 py-1 text-[10px] font-bold ${statusStyles[displayStatus] || 'border-blue-200 bg-blue-50 text-blue-600'}`}>{displayStatus}</span>
                  </button>
                );
              })}
              {!todaysTasks.length && <p className="rounded-2xl bg-white p-4 text-sm text-slate-400 shadow-sm">No tasks scheduled today.</p>}
            </>
          )}
        </div>
        <h2 className="mt-6 text-lg font-bold">View Scheduled Task</h2>
        <section className="mt-4 rounded-2xl bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between"><button aria-label="Previous month" onClick={() => changeMonth(-1)} className="rounded-lg p-2 text-[#2166f3]"><ChevronLeft size={18} /></button><h3 className="text-sm font-bold sm:text-base">{monthDate ? monthDate.toLocaleString('en-US', { month: 'long', year: 'numeric' }) : ''}</h3><button aria-label="Next month" onClick={() => changeMonth(1)} className="rounded-lg p-2 text-[#2166f3]"><ChevronRight size={18} /></button></div>
          <div className="mt-5 grid grid-cols-7 gap-y-2 text-center text-xs sm:gap-y-3 sm:text-sm"><div className="col-span-7 grid grid-cols-7 text-[10px] font-semibold text-slate-400 sm:text-xs">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <span key={day}>{day}</span>)}</div>{calendarDays.map(({ day, muted, date }) => { const active = selectedDate === date; const hasTasks = taskDates.has(date); return <button key={date} disabled={muted} onClick={() => setSelectedDate(date)} className={`relative grid min-h-8 place-items-center rounded-xl font-semibold ${muted ? 'text-slate-300' : active ? 'bg-[#2447b6] text-white' : 'text-slate-800 hover:bg-blue-50'}`}>{day}{hasTasks && !active && <span className="absolute bottom-0.5 h-1.5 w-1.5 rounded-full bg-emerald-500" />}{hasTasks && active && <span className="absolute bottom-0.5 h-1.5 w-1.5 rounded-full bg-white" />}</button>; })}</div>
        </section>

        <section className="mt-4 rounded-2xl bg-white p-4 shadow-sm"><h3 className="font-bold">Task Overview</h3><p className="mt-2 text-sm text-slate-400">{selectedDateLabel}</p><p className={`mt-1 text-sm font-semibold ${selectedTasks.length ? 'text-emerald-600' : 'text-slate-400'}`}>{selectedTasks.length ? `${selectedTasks.length} task${selectedTasks.length === 1 ? '' : 's'} scheduled` : 'No tasks scheduled'}</p></section>

        {selectedTasks.length > 0 && <div className="mt-4 grid gap-3">{selectedTasks.map((task) => {
          const displayStatus = getDisplayStatus(task.rawStatus || task.status);
          return (
            <button type="button" key={`${task.isInstallation ? 'installation' : 'repair'}-${task.id}`} onClick={() => openTask(task)} aria-label={`Open task for ${formatPersonName(task.name)}`} className="flex min-h-[76px] w-full items-center justify-between gap-2 overflow-hidden rounded-2xl border border-slate-200 bg-white px-3 py-3 text-left shadow-sm transition-colors hover:bg-slate-50 sm:gap-3 sm:px-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#2166f3]">{task.isInstallation ? <CalendarDays size={18} /> : <Wrench size={18} />}</span>
                <div className="min-w-0"><h3 className="truncate text-sm font-bold text-slate-900">{formatPersonName(task.name)}</h3><p className="mt-1 truncate text-xs text-slate-400">{formatTaskDate(task.date)}</p></div>
              </div>
              <span className={`shrink-0 rounded-full border px-2 py-1 text-[10px] font-bold ${statusStyles[displayStatus] || 'border-blue-200 bg-blue-50 text-blue-600'}`}>{displayStatus}</span>
            </button>
          );
        })}</div>}
      </div>

      {selectedTask && (
        <div className="fixed inset-0 z-50 bg-slate-950/40" onMouseDown={() => setSelectedTask(null)}>
          <section role="dialog" aria-modal="true" aria-labelledby="selected-task-title" className="absolute inset-y-0 right-0 flex w-full max-w-[720px] flex-col overflow-hidden bg-[#eef4fb] shadow-2xl" onMouseDown={(event) => event.stopPropagation()}>
            <header className="flex shrink-0 items-center justify-between bg-gradient-to-r from-[#1240ad] via-[#1940a4] to-[#1d3c8e] px-5 py-5 text-white shadow-md shadow-blue-950/20 sm:px-7">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/12">{selectedTask.isInstallation ? <CalendarDays size={19} /> : <Wrench size={19} />}</span>
                <div><p className="text-xs font-bold uppercase tracking-widest text-blue-100">Status</p><h2 id="selected-task-title" className="text-xl font-bold">{selectedTask.isInstallation ? getInstallationDisplayStatus(selectedTask.rawStatus) : getDisplayStatus(selectedTask.rawStatus)}</h2></div>
              </div>
              <button type="button" aria-label="Close task details" onClick={() => setSelectedTask(null)} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/15 bg-white/10 transition-colors hover:bg-white/20"><X size={19} /></button>
            </header>
            <div className="scrollbar-hidden min-h-0 flex-1 space-y-4 overflow-y-auto p-4 pb-24 sm:p-6">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-2xs">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Work Order Number</span>
                <span className="rounded-lg bg-blue-50 px-3 py-1 font-mono text-sm font-bold text-[#2166f3]">
                  #{selectedTask.id}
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
                      Visit date &amp; time
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {formatTaskDate(selectedTask.date)}, {selectedTask.time}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Technician</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {formatPersonName(selectedTask.technicianName || 'Not assigned yet')}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-50 text-[#2166f3]">
                    <Wrench size={16} />
                  </span>
                  <h3 className="text-base font-bold text-slate-900">Request details</h3>
                </div>
                <div className="mt-4 space-y-3.5">
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Subscriber</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">{formatPersonName(selectedTask.name)}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        {selectedTask.isInstallation ? 'Request Type' : 'Concern'}
                      </p>
                      <span className="mt-1 inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#2166f3]">
                        {selectedTask.requestType || selectedTask.type}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Service address</p>
                    <p className="mt-1 text-sm font-medium leading-relaxed text-slate-800">
                      {selectedTask.address || 'No address provided'}
                    </p>
                  </div>

                  {selectedTask.description && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Description</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">{selectedTask.description}</p>
                    </div>
                  )}

                  {!selectedTask.isInstallation && (
                    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Details</p>
                      <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                        {selectedTask.details || 'No additional details provided.'}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <h3 className="text-base font-bold text-slate-900">Update Status</h3>
                <p className="mt-0.5 text-xs text-slate-400">Select a new status and save to update this work order.</p>
                <div className="mt-4 grid gap-2.5">
                  {(selectedTask.isInstallation ? installationStatusOptions : repairStatusOptions).map(([value, label]) => {
                    const active = selectedStatus === value;
                    const disabled =
                      isTaskClosed(selectedTask) && value === (selectedTask.isInstallation ? 'Installation_Rescheduled' : 'Closed');
                    return (
                      <button
                        type="button"
                        key={value}
                        disabled={disabled}
                        onClick={() => selectStatus(value, label)}
                        className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-all ${active
                          ? 'border-[#2166f3] bg-blue-50/70 text-[#2166f3] ring-2 ring-blue-100'
                          : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:border-slate-300 hover:bg-white'
                          } disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-slate-50/50`}
                      >
                        <span>{label}</span>
                        <span
                          className={`grid h-4 w-4 place-items-center rounded-full border-2 ${active ? 'border-[#2166f3] bg-[#2166f3] ring-2 ring-inset ring-white' : 'border-slate-300'
                            }`}
                        />
                      </button>
                    );
                  })}
                </div>
                {statusError && (
                  <p
                    role="alert"
                    className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
                  >
                    {statusError}
                  </p>
                )}
                <button
                  type="button"
                  disabled={
                    isSavingStatus ||
                    !selectedStatus ||
                    !hasStatusSelection ||
                    selectedStatus === getCurrentStatusValue(selectedTask!)
                  }
                  onClick={saveTaskStatus}
                  className="mt-4 h-12 w-full rounded-xl bg-[#2166f3] px-4 text-sm font-bold text-white shadow-sm shadow-blue-500/25 transition-colors hover:bg-[#1d57d6] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {isSavingStatus ? 'Saving...' : 'Save Status'}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
      {pendingStatus && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/50 p-4 backdrop-blur-[2px]" onMouseDown={() => setPendingStatus(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-status-title"
            onMouseDown={(event) => event.stopPropagation()}
            className="w-full max-w-sm rounded-3xl border border-slate-200/80 bg-white p-6 text-center shadow-[0_24px_60px_-15px_rgba(15,23,42,0.28)]"
          >
            <div
              className={`mx-auto grid h-12 w-12 place-items-center rounded-2xl ring-4 ${pendingStatus.label.includes('Rescheduled')
                ? 'bg-amber-50 text-amber-600 ring-amber-50/80'
                : 'bg-emerald-50 text-emerald-600 ring-emerald-50/80'
                }`}
            >
              {pendingStatus.label.includes('Rescheduled') ? <CalendarDays size={22} /> : <CheckCircle2 size={22} />}
            </div>
            <h2 id="confirm-status-title" className="mt-4 text-lg font-bold tracking-tight text-slate-950">
              Confirm Status Update
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
              {pendingStatus.label.includes('Rescheduled')
                ? `Are you sure you want to reschedule this ${selectedTask?.isInstallation ? 'installation' : 'repair'}?`
                : `Are you sure you want to mark this ${selectedTask?.isInstallation ? 'installation' : 'repair'} as complete?`}
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-700">
              <span
                className={`h-2 w-2 rounded-full ${pendingStatus.label.includes('Rescheduled') ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
              />
              <span>New status: {pendingStatus.label}</span>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPendingStatus(null)}
                className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSavingStatus}
                onClick={confirmPendingStatus}
                className="h-11 rounded-xl bg-[#2166f3] px-4 text-sm font-bold text-white shadow-sm shadow-blue-500/25 transition-colors hover:bg-[#1d57d6] disabled:cursor-not-allowed disabled:opacity-55"
              >
                {isSavingStatus
                  ? 'Saving...'
                  : pendingStatus.label.includes('Rescheduled')
                    ? 'Yes, Reschedule'
                    : 'Yes, Complete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </PortalShell>
  );
}
