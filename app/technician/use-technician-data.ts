'use client';

import { useQuery } from '@tanstack/react-query';

export type TechnicianAccountData = {
  id: string;
  name: string;
  email: string;
  contact: string;
  status: string;
};

export type TechnicianInstallationData = {
  id: string;
  date: string | null;
  time: string | null;
  type: string;
  status: string;
  notes?: string | null;
  address?: string | null;
  technician?: { name?: string | null } | null;
  subscriber?: { name?: string | null; address?: string | null } | null;
};

export type TechnicianTicketData = {
  id: string;
  subject: string;
  description: string;
  type: string;
  status: string;
  createdAt: string;
  visitDate?: string | null;
  visitTime?: string | null;
  details?: string | null;
  technician?: { name?: string | null } | null;
  subscriber?: { name?: string | null; address?: string | null } | null;
};

export type TechnicianNotificationData = {
  id: string;
  type: string;
  title: string;
  body: string;
  timestamp: string;
  read: boolean;
};

async function fetchJsonData<T>(url: string, errorMessage: string): Promise<T> {
  const response = await fetch(url);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || errorMessage);
  return result.data as T;
}

export function useTechnicianAccount() {
  return useQuery({
    queryKey: ['technician-account'],
    queryFn: () => fetchJsonData<TechnicianAccountData>('/api/technician/account', 'Unable to load profile details.'),
  });
}

export function useTechnicianInstallations() {
  return useQuery({
    queryKey: ['installations'],
    queryFn: () => fetchJsonData<TechnicianInstallationData[]>('/api/installations', 'Unable to load installations.'),
  });
}

export function useTechnicianTickets() {
  return useQuery({
    queryKey: ['tickets'],
    queryFn: () => fetchJsonData<TechnicianTicketData[]>('/api/tickets', 'Unable to load tickets.'),
  });
}

export function useTechnicianNotifications() {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: () => fetchJsonData<TechnicianNotificationData[]>('/api/notifications', 'Unable to load notifications.'),
  });
}
