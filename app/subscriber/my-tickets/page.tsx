'use client';

import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CalendarDays, ChevronRight, Clock3, FileText, Gauge, Plus, Receipt, Router, WifiOff, Wrench, X } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { PortalShell } from '@/app/components/PortalShell';
import { Badge } from '@/app/components/Badge';
import { Spinner } from '@/app/components/Spinner';
import { formatTicketStatus } from '@/app/lib/ticket-status';
import { useSubscriberInstallations, useSubscriberTickets } from '@/app/subscriber/use-subscriber-data';

type Ticket = {
  id: string;
  subscriber?: { name?: string | null; address?: string | null } | null;
  type: string;
  subject: string;
  description: string;
  status: string;
  createdAt: string;
  technicianName?: string | null;
  subscriberName?: string | null;
  subscriberAddress?: string | null;
  displayStatus?: string;
  visitDate?: string | null;
  visitTime?: string | null;
  details?: string | null;
};

const requestTypes = [
  ['Billing_Inquiry', 'Billing Inquiry', 'Statement, payment, or receipt help', Receipt],
  ['No_Internet_Connection', 'No Internet Connection', 'Red LOS light or complete outage', WifiOff],
  ['Slow_Internet_Connection', 'Slow Internet Connection', 'Buffering, high ping, or drops', Gauge],
] as const;

function formatVisitDateTime(ticket: Ticket) {
  if (!ticket.visitDate && !ticket.visitTime) return 'Not scheduled yet';

  const date = ticket.visitDate
    ? new Date(`${ticket.visitDate.slice(0, 10)}T00:00:00`).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : '';

  return date || 'Not scheduled yet';
}

function formatSelectedVisitDateTime(ticket: Ticket) {
  if (ticket.status === 'Submitted' || (!ticket.visitDate && !ticket.visitTime)) return '';

  const date = ticket.visitDate
    ? new Date(`${ticket.visitDate.slice(0, 10)}T00:00:00`).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : '';

  return [date, ticket.visitTime].filter(Boolean).join(', ');
}

function getRequestSortDate(ticket: Ticket) {
  return new Date(ticket.visitDate || ticket.createdAt).getTime();
}

function isHistoryRequest(ticket: Ticket) {
  if (ticket.type === 'Installation') {
    return ['Completed', 'Installation Completed', 'Installation Closed', 'Installation_Closed'].includes(ticket.status);
  }
  return ticket.status === 'Resolved';
}

function formatInstallationStatus(status: string) {
  const normalized = status.replace(/_/g, ' ');
  if (['Scheduled', 'In Progress', 'Installation Confirmed'].includes(normalized)) return 'Installation Confirmed';
  if (['Completed', 'Installation Completed', 'Installation Closed'].includes(normalized)) return 'Installation Closed';
  if (['Cancelled', 'Canceled', 'Installation Rescheduled'].includes(normalized)) return 'Installation Rescheduled';
  return normalized;
}

export default function MyTicketsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'active' | 'history'>('active');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [type, setType] = useState('Billing_Inquiry');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);

  const ticketsQuery = useSubscriberTickets();
  const installationsQuery = useSubscriberInstallations();
  const isRequestsLoading = (ticketsQuery.isLoading && !ticketsQuery.data) || (installationsQuery.isLoading && !installationsQuery.data);

  const tickets = useMemo(() => {
    const ticketItems: Ticket[] = (ticketsQuery.data || []).map((ticket) => ({
      ...ticket,
      technicianName: ticket.technician?.name || null,
      subscriberName: ticket.subscriber?.name || null,
      subscriberAddress: ticket.subscriber?.address || null,
    }));
    const installationItems: Ticket[] = (installationsQuery.data || []).map((installation) => ({
      id: installation.id,
      type: 'Installation',
      subject: installation.type,
      description: installation.type,
      status: formatInstallationStatus(installation.status),
      displayStatus: formatInstallationStatus(installation.status),
      createdAt: installation.date,
      technicianName: installation.technician?.name || null,
      subscriberName: installation.subscriber?.name || null,
      subscriberAddress: installation.subscriber?.address || installation.address || null,
      visitDate: installation.date,
      visitTime: installation.time,
      details: installation.notes || null,
    }));
    return [...ticketItems, ...installationItems].sort(
      (first, second) => getRequestSortDate(second) - getRequestSortDate(first),
    );
  }, [ticketsQuery.data, installationsQuery.data]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);
    const values = Object.fromEntries(new FormData(event.currentTarget));

    try {
      const response = await fetch('/api/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          subject: values.subject,
          description: values.description,
        }),
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to submit request.');

      await queryClient.invalidateQueries({ queryKey: ['tickets'] });
      setIsFormOpen(false);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to submit request.');
    } finally {
      setIsSubmitting(false);
    }
  }

  const visibleTickets = tickets
    .filter((ticket) =>
      tab === 'active' ? !isHistoryRequest(ticket) : isHistoryRequest(ticket),
    )
    .sort((first, second) => getRequestSortDate(second) - getRequestSortDate(first));

  const selectedVisitDateTime = selectedTicket ? formatSelectedVisitDateTime(selectedTicket) : '';

  return (
    <PortalShell role="subscriber">
      <div className="flex h-[calc(100svh-4rem)] touch-pan-y overscroll-none flex-col overflow-hidden bg-[#f7f9fc] lg:h-screen">
        <header style={{ height: 76, minHeight: 76 }} className="flex shrink-0 items-center justify-between gap-3 bg-gradient-to-r from-[#1240ad] via-[#1940a4] to-[#1d3c8e] px-4 py-3 text-white shadow-md shadow-blue-950/20 sm:px-8 lg:px-10">
          <div className="flex items-center gap-3">
            <Link href="/subscriber/my-account" aria-label="Back to home" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/15 bg-white/10 transition-colors duration-150 hover:bg-white/20">
              <ArrowLeft size={19} />
            </Link>
            <h1 className="text-lg font-bold leading-tight sm:text-xl">My Requests</h1>
          </div>

          <button
            onClick={() => setIsFormOpen(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-white/12 px-3 py-2 text-xs font-semibold transition-colors duration-150 hover:bg-white/22 sm:gap-2 sm:px-3.5 sm:py-2.5 sm:text-sm"
          >
            <Plus size={16} /> New Request
          </button>
        </header>

        <div className="border-b border-slate-200 bg-white px-5 sm:px-8 lg:px-10">
          <div className="flex gap-8">
            <button
              onClick={() => setTab('active')}
              className={`flex items-center gap-2 border-b-2 px-0 py-5 text-sm font-semibold transition-colors duration-150 ${
                tab === 'active' ? 'border-[#2166f3] text-[#2166f3]' : 'border-transparent text-slate-400 hover:text-slate-600'
              }`}
            >
              In Progress
              <span className="rounded-full bg-blue-100 px-2 py-1 text-xs text-[#2166f3]">
                {tickets.filter((ticket) => !isHistoryRequest(ticket)).length}
              </span>
            </button>

            <button
              onClick={() => setTab('history')}
              className={`border-b-2 px-0 py-5 text-sm font-semibold transition-colors duration-150 ${
                tab === 'history' ? 'border-[#2166f3] text-[#2166f3]' : 'border-transparent text-slate-400 hover:text-slate-600'
              }`}
            >
              History
            </button>
          </div>
        </div>

        <main className="scrollbar-hidden min-h-0 flex-1 touch-pan-y overscroll-contain overflow-x-hidden overflow-y-auto px-4 py-5 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-7xl">
          {isRequestsLoading ? (
            <div className="grid gap-3">
              {[0, 1, 2].map((item) => (
                <div key={item} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                  <div className="flex items-center gap-3 sm:gap-4">
                    <span className="h-10 w-10 animate-pulse rounded-xl bg-slate-200 sm:h-11 sm:w-11" />
                    <div className="space-y-2">
                      <span className="block h-5 w-28 animate-pulse rounded bg-slate-200" />
                      <span className="block h-3.5 w-36 animate-pulse rounded bg-slate-100" />
                    </div>
                  </div>
                  <span className="h-6 w-20 animate-pulse rounded-full bg-slate-200" />
                </div>
              ))}
            </div>
          ) : visibleTickets.length ? (
            <div className="grid gap-3 pb-6">
              {visibleTickets.map((ticket) => {
                const isInstallation = ticket.type === 'Installation';
                const title = isInstallation
                  ? 'Home Fiber Installation'
                  : ticket.subject || ticket.type.replace(/_/g, ' ');
                const visitText = formatVisitDateTime(ticket);
                const isUnscheduled = visitText === 'Not scheduled yet';

                return (
                  <button
                    type="button"
                    onClick={() => setSelectedTicket(ticket)}
                    className="group flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-2xs transition-all duration-150 hover:border-blue-200 hover:bg-[#f8fbff] hover:shadow-sm sm:gap-4 sm:p-5"
                    key={`${ticket.type}-${ticket.id}`}
                  >
                    <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#2166f3] transition-colors">
                        {isInstallation ? <CalendarDays size={20} /> : <Wrench size={20} />}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-nowrap items-center gap-1.5 whitespace-nowrap">
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600 sm:px-2 sm:text-[11px]">
                            #{ticket.id}
                          </span>
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 sm:text-[11px]">
                            {isInstallation ? 'Installation' : 'Repair'}
                          </span>
                        </div>
                        <h2 className="mt-1 truncate text-base font-bold text-slate-900 sm:text-lg">
                          {title}
                        </h2>
                        <p
                          className={`mt-1 flex items-center gap-1.5 text-xs sm:text-sm ${
                            isUnscheduled ? 'text-slate-400' : 'font-medium text-slate-600'
                          }`}
                        >
                          <Clock3 size={13} className="shrink-0 text-slate-400" />
                          <span className="truncate">{visitText}</span>
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge
                        value={formatTicketStatus(ticket.status)}
                        compact={isInstallation}
                        className="max-w-[7.5rem] shrink-0 justify-center whitespace-normal break-words px-2.5 py-1 text-center text-[10px] leading-3 sm:max-w-none sm:whitespace-nowrap sm:px-3 sm:text-xs sm:leading-normal"
                      />
                      <ChevronRight
                        size={16}
                        className="hidden text-slate-300 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#2166f3] sm:block"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex min-h-96 flex-col items-center justify-center text-center">
              <FileText size={88} className="text-blue-100" />
              <p className="mt-5 text-2xl font-bold text-[#2447b6]">No request yet.</p>
            </div>
          )}
          </div>
        </main>

        {selectedTicket && (
          <div className="fixed inset-0 z-50 bg-slate-950/30" onMouseDown={() => setSelectedTicket(null)}>
            <section
              className="absolute inset-y-0 right-0 flex w-full max-w-245 flex-col overflow-hidden bg-[#eef4fb] p-0 shadow-2xl"
              onMouseDown={(event) => event.stopPropagation()}
            >
              <div className="flex min-h-0 flex-1 flex-col">
                <div className="flex shrink-0 items-center justify-between bg-gradient-to-r from-[#1240ad] via-[#1940a4] to-[#1d3c8e] px-5 py-5 text-white shadow-md shadow-blue-950/20 sm:px-8 lg:px-10">
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/12">
                      {selectedTicket.type === 'Installation' ? <CalendarDays size={18} /> : <Wrench size={18} />}
                    </span>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-widest text-blue-100">Status</p>
                      <p className="text-xl font-bold">{selectedTicket.displayStatus || formatTicketStatus(selectedTicket.status)}</p>
                    </div>
                  </div>

                  <button
                    aria-label="Close request details"
                    onClick={() => setSelectedTicket(null)}
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/15 bg-white/10 transition-colors duration-150 hover:bg-white/20"
                  >
                    <X size={19} />
                  </button>
                </div>

                <div className="scrollbar-hidden min-h-0 flex-1 space-y-4 overflow-y-auto bg-[#eef4fb] p-4 pb-20 sm:p-6">
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-2xs">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Work order number</p>
                    <span className="rounded-lg bg-blue-50 px-3 py-1 font-mono text-sm font-bold text-[#2166f3]">
                      #{selectedTicket.id}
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
                        {selectedVisitDateTime ? (
                          <p className="mt-1 text-sm font-semibold text-slate-900">{selectedVisitDateTime}</p>
                        ) : (
                          <p className="mt-1 text-sm font-medium text-slate-400">Not scheduled yet</p>
                        )}
                      </div>

                      <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Technician</p>
                        <p
                          className={`mt-1 text-sm font-semibold ${
                            selectedTicket.technicianName ? 'text-slate-900' : 'font-medium text-slate-400'
                          }`}
                        >
                          {selectedTicket.technicianName || 'Not assigned yet'}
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
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Name</p>
                          <p className="mt-1 text-sm font-semibold text-slate-900">
                            {selectedTicket.subscriberName || 'Not available'}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            {selectedTicket.type === 'Installation' ? 'Service Type' : 'Concern'}
                          </p>
                          <span className="mt-1 inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#2166f3]">
                            {selectedTicket.type === 'Installation' ? 'Installation' : selectedTicket.subject}
                          </span>
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Service address
                        </p>
                        <p className="mt-1 text-sm font-medium leading-relaxed text-slate-800">
                          {selectedTicket.subscriberAddress || 'No address provided'}
                        </p>
                      </div>

                      {selectedTicket.type !== 'Installation' && (
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            Description
                          </p>
                          <p className="mt-1 text-sm font-semibold text-slate-900">
                            {selectedTicket.type.replace(/_/g, ' ')}
                          </p>
                        </div>
                      )}

                      {selectedTicket.type !== 'Installation' && (
                        <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Details</p>
                          {selectedTicket.details || selectedTicket.description ? (
                            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                              {selectedTicket.details || selectedTicket.description}
                            </p>
                          ) : (
                            <p className="mt-1 text-sm font-medium text-slate-400">
                              No additional details provided.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {isFormOpen && (
          <div
            className="modal-overlay fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-[1px] sm:items-center sm:p-5"
            onMouseDown={() => !isSubmitting && setIsFormOpen(false)}
          >
            <section
              className="modal-panel max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:max-w-lg sm:rounded-3xl sm:p-6"
              onMouseDown={(event) => event.stopPropagation()}
            >
              <div className="mx-auto mb-4 h-1 w-12 rounded-full bg-slate-200 sm:hidden" />

              <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#2166f3]">
                    <Router size={20} />
                  </span>
                  <div>
                    <h2 className="text-lg font-bold tracking-tight text-slate-950">New Support Request</h2>
                    <p className="text-xs text-slate-500">Tell us about your concern and our team will assist you.</p>
                  </div>
                </div>

                <button
                  type="button"
                  aria-label="Close request form"
                  onClick={() => !isSubmitting && setIsFormOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={submit} className="mt-5 space-y-4">
                <fieldset>
                  <legend className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Request type
                  </legend>
                  <div className="mt-2.5 grid gap-2.5">
                    {requestTypes.map(([value, label, hint, TypeIcon]) => {
                      const active = type === value;
                      return (
                        <button
                          type="button"
                          key={value}
                          onClick={() => setType(value)}
                          className={`flex items-center gap-3.5 rounded-xl border p-3 text-left transition-all ${
                            active
                              ? 'border-[#2166f3] bg-blue-50/70 ring-2 ring-blue-100'
                              : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-white'
                          }`}
                        >
                          <span
                            className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${
                              active ? 'bg-[#2166f3] text-white' : 'bg-white text-slate-500 border border-slate-200'
                            }`}
                          >
                            <TypeIcon size={17} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className={`block text-sm font-bold ${active ? 'text-[#2166f3]' : 'text-slate-800'}`}>
                              {label}
                            </span>
                            <span className="block text-xs text-slate-500">{hint}</span>
                          </span>
                          <span
                            className={`h-4 w-4 shrink-0 rounded-full border-2 ${
                              active ? 'border-[#2166f3] bg-[#2166f3] ring-2 ring-inset ring-white' : 'border-slate-300'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Subject *</span>
                  <input
                    required
                    name="subject"
                    placeholder="Brief description of your concern"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#2166f3] focus:bg-white focus:ring-2 focus:ring-blue-100"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Details *</span>
                  <textarea
                    required
                    name="description"
                    rows={4}
                    placeholder="Describe the issue in detail (e.g. router lights, affected devices)..."
                    className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#2166f3] focus:bg-white focus:ring-2 focus:ring-blue-100"
                  />
                </label>

                {error && (
                  <p
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
                  >
                    {error}
                  </p>
                )}

                <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setIsFormOpen(false)}
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-50 sm:w-auto sm:flex-1"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#2166f3] px-5 text-sm font-bold text-white shadow-sm shadow-blue-500/25 transition-colors hover:bg-[#1d57d6] disabled:opacity-60 sm:w-auto sm:flex-[1.5]"
                  >
                    {isSubmitting && <Spinner />}
                    {isSubmitting ? 'Submitting...' : 'Submit Request'}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}
      </div>
    </PortalShell>
  );
}
