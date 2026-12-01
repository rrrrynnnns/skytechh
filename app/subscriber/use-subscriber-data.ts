'use client';

import { useQuery } from '@tanstack/react-query';

export type SubscriberAccountData = {
  id: string;
  name: string;
  email?: string;
  contact: string;
  address?: string;
  province?: string;
  city?: string;
  barangay?: string;
  street?: string;
  zipCode?: string;
  planName: string;
  speedMbps: number;
  monthlyPrice: number;
  cutoffDay: number;
  billingDay: number;
};

export type SubscriberBillData = {
  id: string;
  billingPeriod: string;
  amount: number;
  dueDate: string;
  status: string;
  paidAt?: string | null;
  referenceNumber?: string | null;
  paymentMethod?: 'GCash' | 'Walk-in' | null;
  receiptImage?: string | null;
};

export type SubscriberTicketData = {
  id: string;
  type: string;
  subject: string;
  description: string;
  details?: string | null;
  status: string;
  createdAt: string;
  updatedAt?: string | null;
  visitDate?: string | null;
  visitTime?: string | null;
  technician?: { name?: string | null } | null;
  subscriber?: { name?: string | null; address?: string | null } | null;
};

export type SubscriberInstallationData = {
  id: string;
  date: string;
  time: string;
  type: string;
  status: string;
  address?: string | null;
  notes?: string | null;
  technician?: { name?: string | null } | null;
  subscriber?: { name?: string | null; address?: string | null } | null;
};

export type SubscriberNotificationData = {
  id: string;
  title: string;
  body: string;
  type: string;
  timestamp: string;
  read: boolean;
};

async function fetchJsonData<T>(url: string, errorMessage: string): Promise<T> {
  const response = await fetch(url);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || errorMessage);
  return result.data as T;
}

export function useSubscriberAccount() {
  return useQuery({
    queryKey: ['account'],
    queryFn: () => fetchJsonData<SubscriberAccountData>('/api/account', 'Unable to load account.'),
  });
}

export function useSubscriberBills() {
  return useQuery({
    queryKey: ['bills'],
    queryFn: () => fetchJsonData<SubscriberBillData[]>('/api/bills', 'Unable to load bills.'),
  });
}

export function useSubscriberTickets() {
  return useQuery({
    queryKey: ['tickets'],
    queryFn: () => fetchJsonData<SubscriberTicketData[]>('/api/tickets', 'Unable to load requests.'),
  });
}

export function useSubscriberInstallations() {
  return useQuery({
    queryKey: ['installations'],
    queryFn: () => fetchJsonData<SubscriberInstallationData[]>('/api/installations', 'Unable to load installations.'),
  });
}

export function useSubscriberNotifications() {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: () => fetchJsonData<SubscriberNotificationData[]>('/api/notifications', 'Unable to load notifications.'),
  });
}
