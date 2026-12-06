'use client';

import { useQueryClient } from '@tanstack/react-query';
import { CalendarDays, CheckCircle2, FileText, Wrench, X } from 'lucide-react';
import { useMemo, useState, useSyncExternalStore } from 'react';
import { PortalShell } from '@/app/components/PortalShell';
import { formatPersonName } from '@/app/lib/name';
import { formatTicketStatus } from '@/app/lib/ticket-status';
import { useTechnicianInstallations, useTechnicianTickets } from '@/app/technician/use-technician-data';

type Task = readonly [string, string, string, string, string, string];

type InstallationApiItem = { id: string; date: string | null; time: string | null; type: string; status: string; address?: string | null; technician?: { name?: string | null } | null; subscriber?: { name?: string | null; address?: string | null } | null };
type Ticket = { id: string; type: string; subject: string; description: string; status: string; createdAt: string; visitDate?: string | null; visitTime?: string | null; details?: string | null; technician?: { name: string } | null; subscriber?: { name: string; address?: string | null } };

const taskCategories = ['All', 'Installation', 'Repair'] as const;
const subStatusFilters = ['All', 'Confirmed', 'Rescheduled', 'Closed'] as const;
const installationStatusOptions = [
  ['Installation_Closed', 'Installation Closed'],
  ['Installation_Rescheduled', 'Installation Rescheduled'],
] as const;
const technicianTicketStatuses = [
  ['Resolved', 'Repair Closed'],
  ['Closed', 'Repair Rescheduled'],
] as const;

const statusStyles: Record<string, string> = {
  Submitted: 'border-blue-200 bg-blue-50 text-blue-600',
  'Repair Confirmed': 'border-emerald-200 bg-emerald-50 text-emerald-600',
  'Installation Confirmed': 'border-emerald-200 bg-emerald-50 text-emerald-600',
  'Repair Closed': 'border-slate-200 bg-slate-50 text-slate-600',
  'Installation Closed': 'border-slate-200 bg-slate-50 text-slate-600',
  'Repair Rescheduled': 'border-amber-200 bg-amber-50 text-amber-600',
  'Installation Rescheduled': 'border-amber-200 bg-amber-50 text-amber-600',
};

function formatVisitDateTime(ticket: Ticket) {
  if (!ticket.visitDate && !ticket.visitTime) return 'Not scheduled yet';
  const date = ticket.visitDate
    ? new Date(`${ticket.visitDate.slice(0, 10)}T00:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    : '';
  return [date, ticket.visitTime].filter(Boolean).join(', ') || 'Not scheduled yet';
}

function formatVisitDateOnly(ticket: Ticket) {
  if (!ticket.visitDate) return 'Not scheduled yet';
  return new Date(`${ticket.visitDate.slice(0, 10)}T00:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function formatTaskDate(date?: string | null) {
  if (!date) return 'Not scheduled yet';
  const parsed = new Date(`${date.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return 'Not scheduled yet';
  return parsed.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function formatInstallationVisitDateTime(installation: InstallationApiItem) {
  if (!installation.date && !installation.time) return 'Not scheduled yet';
  const dateLabel = installation.date ? formatTaskDate(installation.date) : '';
  const validDateLabel = dateLabel !== 'Not scheduled yet' ? dateLabel : '';
  return [validDateLabel, installation.time].filter(Boolean).join(', ') || 'Not scheduled yet';
}

function formatInstallationStatus(status: string) {
  const normalized = String(status || '').trim();
  const displayMap: Record<string, string> = {
    Scheduled: 'Installation Confirmed',
    'In Progress': 'Installation Confirmed',
    In_Progress: 'Installation Confirmed',
    'Installation Confirmed': 'Installation Confirmed',
    Installation_Confirmed: 'Installation Confirmed',
    Completed: 'Installation Closed',
    'Installation Closed': 'Installation Closed',
    Installation_Closed: 'Installation Closed',
    Cancelled: 'Installation Rescheduled',
    'Installation Rescheduled': 'Installation Rescheduled',
    Installation_Rescheduled: 'Installation Rescheduled',
  };
  return displayMap[normalized] || normalized.replace(/_/g, ' ');
}

function getInstallationStatusValue(status: string) {
  return formatInstallationStatus(status);
}

function getInstallationStatusOptionValue(status: string) {
  const displayStatus = formatInstallationStatus(status);
  return installationStatusOptions.find(([, label]) => label === displayStatus)?.[0] || '';
}

function getRepairStatusOptionValue(status: string) {
  const normalized = String(status || '').trim().replace(/_/g, ' ');
  if (normalized === 'Resolved' || normalized === 'Repair Closed') return 'Resolved';
  if (normalized === 'Closed' || normalized === 'Repair Rescheduled') return 'Closed';
  return '';
}

function isInstallationClosed(status: string) {
  return getInstallationStatusOptionValue(status) === 'Installation_Closed';
}

function isRepairClosed(status: string) {
  return getRepairStatusOptionValue(status) === 'Resolved';
}

const subscribeNoop = () => () => {};

export default function TechnicianTaskList() {
  const queryClient = useQueryClient();
  const isHydrated = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const [filter, setFilter] = useState('All');
  const [requestedTaskIdOverride, setRequestedTaskId] = useState<string | null | undefined>(undefined);
  const requestedTaskId = requestedTaskIdOverride !== undefined
    ? requestedTaskIdOverride
    : isHydrated
      ? new URLSearchParams(window.location.search).get('taskId')
      : null;
  const [selectedTicketState, setSelectedTicket] = useState<Ticket | null>(null);
  const [selectedInstallationState, setSelectedInstallation] = useState<InstallationApiItem | null>(null);
  const [ticketStatusOverride, setTicketStatus] = useState<string | null>(null);
  const [installationStatusOverride, setInstallationStatus] = useState<string | null>(null);
  const [pendingStatus, setPendingStatus] = useState<{ value: string; label: string } | null>(null);
  const [hasStatusSelection, setHasStatusSelection] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const installationsQuery = useTechnicianInstallations();
  const ticketsQuery = useTechnicianTickets();
  const isTasksLoading = (installationsQuery.isLoading && !installationsQuery.data) || (ticketsQuery.isLoading && !ticketsQuery.data);

  const installations: InstallationApiItem[] = useMemo(() => installationsQuery.data ?? [], [installationsQuery.data]);
  const tickets: Ticket[] = useMemo(() => (ticketsQuery.data ?? []) as Ticket[], [ticketsQuery.data]);
  const selectedInstallation = useMemo(() => {
    if (selectedInstallationState) return selectedInstallationState;
    if (!requestedTaskId || selectedTicketState) return null;
    return installations.find((item) => item.id === requestedTaskId) ?? null;
  }, [selectedInstallationState, selectedTicketState, requestedTaskId, installations]);
  const selectedTicket = useMemo(() => {
    if (selectedTicketState) return selectedTicketState;
    if (!requestedTaskId || selectedInstallation) return null;
    return tickets.find((ticket) => ticket.id === requestedTaskId) ?? null;
  }, [selectedTicketState, selectedInstallation, requestedTaskId, tickets]);
  const installationStatus =
    installationStatusOverride ??
    (selectedInstallation ? getInstallationStatusOptionValue(selectedInstallation.status) : '');
  const ticketStatus =
    ticketStatusOverride ??
    (selectedTicket ? (selectedTicket.status === 'Open' ? 'In Progress' : selectedTicket.status.replace(/_/g, ' ')) : 'Open');
  const tasks: Task[] = useMemo(
    () =>
      installations.map((item) => [
        item.id,
        item.subscriber?.name || 'Subscriber',
        item.type.replace(/_/g, ' '),
        item.time || '',
        getInstallationStatusValue(item.status),
        item.date?.slice(0, 10) || '',
      ]),
    [installations],
  );
  const visibleTasks = tasks.filter((task) => filter === 'All' || filter === 'Installation' || task[4] === filter);
  const visibleTickets = tickets.filter((ticket) => {
    if (filter === 'All' || filter === 'Repair') return true;
    if (!filter.startsWith('Repair')) return false;
    return formatTicketStatus(ticket.status) === filter;
  });
  const activeCategory = filter.startsWith('Installation') ? 'Installation' : filter.startsWith('Repair') ? 'Repair' : filter;
  const activeSubStatus = filter.endsWith('Confirmed') ? 'Confirmed' : filter.endsWith('Rescheduled') ? 'Rescheduled' : filter.endsWith('Closed') ? 'Closed' : 'All';
  const visibleTaskCards = [
    ...visibleTickets.map((ticket) => ({
      kind: 'repair' as const,
      id: ticket.id,
      sortKey: `${(ticket.visitDate || ticket.createdAt).slice(0, 10)} ${ticket.visitTime || ''}`,
      ticket,
    })),
    ...visibleTasks.map((task) => ({
      kind: 'installation' as const,
      id: task[0],
      sortKey: `${task[5]} ${task[3]}`,
      task,
    })),
  ].sort((first, second) => second.sortKey.localeCompare(first.sortKey));
  const currentDate = new Date();
  const today = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(currentDate.getDate()).padStart(2, '0')}`;
  const allStatuses = [...tasks.map((task) => task[4]), ...tickets.map((ticket) => formatTicketStatus(ticket.status))];
  const counts = {
    total: tasks.length + tickets.length,
    today: tasks.filter((task) => task[5] === today).length + tickets.filter((ticket) => ticket.visitDate?.slice(0, 10) === today).length,
    pending: allStatuses.filter((status) => status.endsWith('Confirmed') || status.endsWith('Rescheduled')).length,
    done: allStatuses.filter((status) => status.endsWith('Closed')).length,
  };

  function selectStatus(value: string, label: string, setStatus: (status: string) => void) {
    const currentStatus = selectedInstallation ? installationStatus : ticketStatus;
    if (value === currentStatus) {
      setStatus(value);
      setHasStatusSelection(true);
      return;
    }
    if (label.includes('Closed') || label.includes('Rescheduled')) {
      setPendingStatus({ value, label });
      return;
    }
    setStatus(value);
    setHasStatusSelection(true);
  }

  function confirmPendingStatus() {
    if (!pendingStatus) return;
    if (selectedInstallation) setInstallationStatus(pendingStatus.value);
    else setTicketStatus(pendingStatus.value);
    setHasStatusSelection(true);
    setPendingStatus(null);
  }

  function closeTaskDrawer() {
    setRequestedTaskId(null);
    setSelectedTicket(null);
    setSelectedInstallation(null);
    setTicketStatus(null);
    setInstallationStatus(null);
    setHasStatusSelection(false);
  }

  function openTicket(ticket: Ticket) {
    setRequestedTaskId(null);
    setSelectedTicket(ticket);
    setSelectedInstallation(null);
    setTicketStatus(ticket.status === 'Open' ? 'In Progress' : ticket.status.replace(/_/g, ' '));
    setInstallationStatus(null);
    setHasStatusSelection(false);
  }

  function openInstallationTask(taskId: string) {
    const installation = installations.find((item) => item.id === taskId) || null;
    if (!installation) return;
    setRequestedTaskId(null);
    setSelectedTicket(null);
    setSelectedInstallation(installation);
    setTicketStatus(null);
    setInstallationStatus(getInstallationStatusOptionValue(installation.status));
    setHasStatusSelection(false);
  }

  async function saveTicketStatus() {
    if (!selectedTicket) return;
    setIsSaving(true);
    try {
      const response = await fetch(`/api/tickets/${selectedTicket.id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: ticketStatus, ...(ticketStatus === 'Closed' ? { technicianId: null, visitDate: null, visitTime: null } : {}) }),
      });
      if (!response.ok) return;
      await queryClient.invalidateQueries({ queryKey: ['tickets'] });
      closeTaskDrawer();
    } finally {
      setIsSaving(false);
    }
  }

  async function saveInstallationStatus() {
    if (!selectedInstallation) return;
    setIsSaving(true);
    try {
      const response = await fetch(`/api/installations/${selectedInstallation.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: installationStatus, ...(installationStatus === 'Installation_Rescheduled' ? { technicianId: null, date: null, time: null, technicianName: null } : {}) }),
      });
      if (!response.ok) return;
      await queryClient.invalidateQueries({ queryKey: ['installations'] });
      closeTaskDrawer();
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <PortalShell role="technician">
      <div className="flex h-[calc(100svh-4rem)] flex-col overflow-hidden bg-[#eef4fb]">
        <header style={{ height: 76, minHeight: 76 }} className="flex shrink-0 items-center bg-gradient-to-r from-[#1240ad] via-[#1940a4] to-[#1d3c8e] px-4 py-3 text-white shadow-md shadow-blue-950/20 sm:px-8 lg:px-10">
          <div className="mx-auto w-full max-w-7xl">
            <h1 className="text-lg font-bold leading-tight sm:text-xl">My Tasks</h1>
          </div>
        </header>

        <div className="min-h-0 flex-1 px-4 py-4 sm:px-8 sm:py-6 lg:px-10">
          <div className="mx-auto flex h-full min-h-0 max-w-7xl flex-col">
            <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
              {[
                [counts.total, 'Total'],
                [counts.today, 'Today'],
                [counts.pending, 'Pending'],
                [counts.done, 'Done'],
              ].map(([value, label]) => (
                <article key={label} className="rounded-2xl border border-slate-100 bg-white px-2 py-4 text-center shadow-sm sm:p-4">
                  {isTasksLoading ? (
                    <span className="mx-auto block h-7 w-10 animate-pulse rounded-md bg-slate-200 sm:h-8" />
                  ) : (
                    <p className="text-xl font-bold text-[#2447b6] sm:text-2xl">{value}</p>
                  )}
                  <p className="mt-1 text-[10px] text-slate-400 sm:text-xs">{label}</p>
                </article>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-3 rounded-xl border border-slate-200 bg-white p-1">
              {taskCategories.map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => setFilter(category)}
                  className={`min-h-10 rounded-lg px-2 text-xs font-semibold transition-colors ${activeCategory === category ? 'bg-[#2447b6] text-white' : 'text-slate-500 hover:bg-slate-50'}`}
                >
                  {category}
                </button>
              ))}
            </div>

            {activeCategory !== 'All' && <div className="mt-2 grid grid-cols-4 gap-2 md:flex md:flex-wrap">
              {subStatusFilters.map((subStatus) => {
                const nextFilter = subStatus === 'All' ? activeCategory : `${activeCategory} ${subStatus}`;
                return (
                  <button
                    key={subStatus}
                    type="button"
                    onClick={() => setFilter(nextFilter)}
                    className={`min-h-9 rounded-full border px-2 text-[11px] font-semibold transition-colors md:px-4 md:text-xs ${activeSubStatus === subStatus ? 'border-[#2447b6] bg-[#2447b6] text-white' : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'}`}
                  >
                    {subStatus}
                  </button>
                );
              })}
            </div>}

            <div className="scrollbar-hidden mt-4 min-h-0 flex-1 touch-pan-y overscroll-contain overflow-y-auto">
              <div className="grid gap-3 pb-2">
                {isTasksLoading ? (
                  [0, 1, 2].map((item) => (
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
                    {visibleTaskCards.map((item) => item.kind === 'repair' ? (
                      <button type="button" key={`repair-${item.id}`} onClick={() => openTicket(item.ticket)} className="flex min-h-[76px] w-full items-center justify-between gap-2 overflow-hidden rounded-2xl border border-slate-200 bg-white px-3 py-3 text-left shadow-sm transition-colors hover:bg-slate-50 sm:gap-3 sm:px-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#2166f3]"><Wrench size={18} /></span>
                          <div className="min-w-0 flex-1">
                            <h2 className="truncate text-sm font-bold text-slate-900">{formatPersonName(item.ticket.subscriber?.name || 'Subscriber')}</h2>
                            <p className="mt-1 truncate text-xs text-slate-400">{formatVisitDateOnly(item.ticket)}</p>
                          </div>
                        </div>
                        <span className={`shrink-0 rounded-full border px-2 py-1 text-[10px] font-bold ${statusStyles[formatTicketStatus(item.ticket.status)] || 'border-blue-200 bg-blue-50 text-blue-600'}`}>{formatTicketStatus(item.ticket.status)}</span>
                      </button>
                    ) : (
                      <button type="button" key={`installation-${item.id}`} onClick={() => openInstallationTask(item.id)} className="flex min-h-[76px] w-full items-center justify-between gap-2 overflow-hidden rounded-2xl border border-slate-200 bg-white px-3 py-3 text-left shadow-sm transition-colors hover:bg-slate-50 sm:gap-3 sm:px-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#2166f3]"><CalendarDays size={18} /></span>
                          <div className="min-w-0 flex-1">
                            <h2 className="truncate text-sm font-bold text-slate-900">{formatPersonName(item.task[1])}</h2>
                            <p className="mt-1 truncate text-xs text-slate-400">{formatTaskDate(item.task[5])}</p>
                          </div>
                        </div>
                        <span className={`shrink-0 rounded-full border px-2 py-1 text-[10px] font-bold ${statusStyles[item.task[4]] || 'border-blue-200 bg-blue-50 text-blue-600'}`}>{item.task[4]}</span>
                      </button>
                    ))}
                    {!visibleTasks.length && !visibleTickets.length && <p className="rounded-2xl bg-white p-4 text-sm text-slate-400 shadow-sm">No tasks found for this filter.</p>}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {(selectedTicket || selectedInstallation) && (
          <div className="fixed inset-0 z-50 bg-slate-950/40" onMouseDown={closeTaskDrawer}>
            <section className="absolute inset-y-0 right-0 flex w-full max-w-[980px] flex-col overflow-hidden bg-[#eef4fb] shadow-2xl" onMouseDown={(event) => event.stopPropagation()}>
              <header className="flex shrink-0 items-center justify-between bg-gradient-to-r from-[#1240ad] via-[#1940a4] to-[#1d3c8e] px-5 py-5 text-white shadow-md shadow-blue-950/20 sm:px-7">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/12"><FileText size={19} /></span>
                  <div><p className="text-xs font-bold uppercase tracking-widest text-blue-100">Status</p><h2 className="text-xl font-bold">{selectedInstallation ? formatInstallationStatus(selectedInstallation.status || 'Scheduled') : formatTicketStatus(selectedTicket?.status || 'Open')}</h2></div>
                </div>
                <button aria-label="Close ticket details" onClick={closeTaskDrawer} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/15 bg-white/10 transition-colors hover:bg-white/20"><X size={19} /></button>
              </header>
              <div className="scrollbar-hidden min-h-0 flex-1 space-y-4 overflow-y-auto p-4 pb-24 sm:p-6">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-2xs">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Work Order Number</span>
                  <span className="rounded-lg bg-blue-50 px-3 py-1 font-mono text-sm font-bold text-[#2166f3]">
                    #{selectedInstallation?.id || selectedTicket?.id}
                  </span>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                  <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-50 text-[#2166f3]">
                      <FileText size={16} />
                    </span>
                    <h3 className="text-base font-bold text-slate-900">Work order details</h3>
                  </div>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Visit date &amp; time
                      </p>
                      <p
                        className={`mt-1 text-sm font-semibold ${(
                          selectedInstallation
                            ? selectedInstallation.date || selectedInstallation.time
                            : selectedTicket?.visitDate || selectedTicket?.visitTime
                        )
                          ? 'text-slate-900'
                          : 'text-slate-400'
                          }`}
                      >
                        {selectedInstallation
                          ? formatInstallationVisitDateTime(selectedInstallation)
                          : formatVisitDateTime(selectedTicket as Ticket)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Technician</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {selectedInstallation?.technician?.name || selectedTicket?.technician?.name || 'Not assigned yet'}
                      </p>
                    </div>
                  </div>
                </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                    <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
                      <span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-50 text-[#2166f3]">
                        <FileText size={16} />
                      </span>
                      <h3 className="text-base font-bold text-slate-900">Request details</h3>
                    </div>
                    <div className="mt-4 space-y-3.5">
                      <div className="grid gap-3.5 sm:grid-cols-2">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Subscriber</p>
                          <p className="mt-1 text-sm font-semibold text-slate-900">
                            {formatPersonName(
                              selectedInstallation?.subscriber?.name || selectedTicket?.subscriber?.name || 'Subscriber',
                            )}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            {selectedInstallation ? 'Request Type' : 'Concern'}
                          </p>
                          <span className="mt-1 inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#2166f3]">
                            {selectedInstallation
                              ? selectedInstallation.type.replace(/_/g, ' ')
                              : selectedTicket?.type.replace(/_/g, ' ')}
                          </span>
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Service address
                        </p>
                        <p className="mt-1 text-sm font-medium leading-relaxed text-slate-800">
                          {selectedInstallation?.address ||
                            selectedInstallation?.subscriber?.address ||
                            selectedTicket?.subscriber?.address ||
                            'No address provided'}
                        </p>
                      </div>

                      {!selectedInstallation && selectedTicket && (
                        <>
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Description</p>
                            <p className="mt-1 text-sm font-semibold text-slate-900">{selectedTicket.subject}</p>
                          </div>
                          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Details</p>
                            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                              {selectedTicket.details || selectedTicket.description || 'No additional details provided.'}
                            </p>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {selectedInstallation ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                      <h3 className="text-base font-bold text-slate-900">Update Status</h3>
                      <p className="mt-0.5 text-xs text-slate-400">
                        Select a new status and save to update this installation.
                      </p>
                      <div className="mt-4 grid gap-2.5">
                        {installationStatusOptions.map(([value, label]) => {
                          const active = installationStatus === value;
                          const disabled =
                            value === 'Installation_Rescheduled' && isInstallationClosed(selectedInstallation.status);
                          return (
                            <button
                              type="button"
                              key={value}
                              disabled={disabled}
                              onClick={() => selectStatus(value, label, setInstallationStatus)}
                              className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-all ${active
                                ? 'border-[#2166f3] bg-blue-50/70 text-[#2166f3] ring-2 ring-blue-100'
                                : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:border-slate-300 hover:bg-white'
                                } disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-slate-50/50`}
                            >
                              <span>{label}</span>
                              <span
                                className={`grid h-4 w-4 place-items-center rounded-full border-2 ${active
                                  ? 'border-[#2166f3] bg-[#2166f3] ring-2 ring-inset ring-white'
                                  : 'border-slate-300'
                                  }`}
                              />
                            </button>
                          );
                        })}
                      </div>
                      <button
                        disabled={
                          isSaving ||
                          !installationStatus ||
                          !hasStatusSelection ||
                          installationStatus === getInstallationStatusOptionValue(selectedInstallation?.status || '')
                        }
                        onClick={saveInstallationStatus}
                        className="mt-4 h-12 w-full rounded-xl bg-[#2166f3] px-4 text-sm font-bold text-white shadow-sm shadow-blue-500/25 transition-colors hover:bg-[#1d57d6] disabled:cursor-not-allowed disabled:opacity-55"
                      >
                        {isSaving ? 'Saving...' : 'Save Status'}
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                      <h3 className="text-base font-bold text-slate-900">Update Status</h3>
                      <p className="mt-0.5 text-xs text-slate-400">
                        Select a new status and save to update this repair ticket.
                      </p>
                      <div className="mt-4 grid gap-2.5">
                        {technicianTicketStatuses.map(([value, label]) => {
                          const active = ticketStatus === value;
                          const disabled = value === 'Closed' && isRepairClosed(selectedTicket?.status || '');
                          return (
                            <button
                              type="button"
                              key={value}
                              disabled={disabled}
                              onClick={() => selectStatus(value, label, setTicketStatus)}
                              className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-all ${active
                                ? 'border-[#2166f3] bg-blue-50/70 text-[#2166f3] ring-2 ring-blue-100'
                                : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:border-slate-300 hover:bg-white'
                                } disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-slate-50/50`}
                            >
                              <span>{label}</span>
                              <span
                                className={`grid h-4 w-4 place-items-center rounded-full border-2 ${active
                                  ? 'border-[#2166f3] bg-[#2166f3] ring-2 ring-inset ring-white'
                                  : 'border-slate-300'
                                  }`}
                              />
                            </button>
                          );
                        })}
                      </div>
                      <button
                        disabled={
                          isSaving ||
                          !ticketStatus ||
                          ticketStatus === 'Open' ||
                          !hasStatusSelection ||
                          ticketStatus === getRepairStatusOptionValue(selectedTicket?.status || '')
                        }
                        onClick={saveTicketStatus}
                        className="mt-4 h-12 w-full rounded-xl bg-[#2166f3] px-4 text-sm font-bold text-white shadow-sm shadow-blue-500/25 transition-colors hover:bg-[#1d57d6] disabled:cursor-not-allowed disabled:opacity-55"
                      >
                        {isSaving ? 'Saving...' : 'Save Status'}
                      </button>
                    </div>
                  )}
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
                    ? `Are you sure you want to reschedule this ${selectedInstallation ? 'installation' : 'repair'}?`
                    : `Are you sure you want to mark this ${selectedInstallation ? 'installation' : 'repair'} as complete?`}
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
                    disabled={isSaving}
                    onClick={confirmPendingStatus}
                    className="h-11 rounded-xl bg-[#2166f3] px-4 text-sm font-bold text-white shadow-sm shadow-blue-500/25 transition-colors hover:bg-[#1d57d6] disabled:cursor-not-allowed disabled:opacity-55"
                  >
                    {isSaving
                      ? 'Saving...'
                      : pendingStatus.label.includes('Rescheduled')
                        ? 'Yes, Reschedule'
                        : 'Yes, Complete'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
    </PortalShell>
  );
}
