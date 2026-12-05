'use client';

import { useQuery } from '@tanstack/react-query';

async function fetchJson<T>(url: string, errorMessage: string): Promise<T> {
  const response = await fetch(url);
  const result = await response.json();
  if (!response.ok) throw new Error(result?.error || errorMessage);
  return result as T;
}

async function fetchJsonData<T>(url: string, errorMessage: string): Promise<T> {
  const result = await fetchJson<{ data: T }>(url, errorMessage);
  return result.data;
}

export function useAdminReports<T = unknown>() {
  return useQuery({
    queryKey: ['admin-reports'],
    queryFn: () => fetchJson<T>('/api/reports', 'Unable to load reports.'),
  });
}

export function useAdminSubscribers<T = unknown[]>() {
  return useQuery({
    queryKey: ['admin-subscribers'],
    queryFn: () => fetchJsonData<T>('/api/subscribers', 'Unable to load subscribers.'),
  });
}

export function useAdminSettings<T = unknown>() {
  return useQuery({
    queryKey: ['admin-settings'],
    queryFn: () => fetchJsonData<T>('/api/settings', 'Unable to load settings.'),
  });
}

export function useAdminBills<T = unknown[]>() {
  return useQuery({
    queryKey: ['admin-bills'],
    queryFn: () => fetchJsonData<T>('/api/bills', 'Unable to load bills.'),
  });
}

export function useAdminBookings<T = unknown[]>() {
  return useQuery({
    queryKey: ['admin-bookings'],
    queryFn: () => fetchJsonData<T>('/api/bookings', 'Unable to load bookings.'),
  });
}

export function useAdminInstallations<T = unknown[]>() {
  return useQuery({
    queryKey: ['admin-installations'],
    queryFn: () => fetchJsonData<T>('/api/installations', 'Unable to load installations.'),
  });
}

export function useAdminTechnicians<T = unknown[]>() {
  return useQuery({
    queryKey: ['admin-technicians'],
    queryFn: () => fetchJsonData<T>('/api/technicians', 'Unable to load technicians.'),
  });
}

export function useAdminTickets<T = unknown[]>() {
  return useQuery({
    queryKey: ['admin-tickets'],
    queryFn: () => fetchJsonData<T>('/api/tickets', 'Unable to load support tickets.'),
  });
}

export function useAdminNotifications<T = unknown[]>() {
  return useQuery({
    queryKey: ['admin-notifications'],
    queryFn: () => fetchJsonData<T>('/api/notifications', 'Unable to load notifications.'),
  });
}

export function useAdminAuditLogs<T = unknown[]>() {
  return useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: () => fetchJsonData<T>('/api/audit-logs', 'Unable to load system audit logs.'),
  });
}

export function useAdminMaintenance<T = unknown>() {
  return useQuery({
    queryKey: ['admin-maintenance'],
    queryFn: () => fetchJsonData<T>('/api/maintenance', 'Unable to load maintenance settings.'),
  });
}
