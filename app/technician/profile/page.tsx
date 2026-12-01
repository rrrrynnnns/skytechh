'use client';

import { ArrowLeft, ChevronRight, Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { signOut } from 'next-auth/react';
import { PortalShell } from '@/app/components/PortalShell';
import { formatPersonName } from '@/app/lib/name';
import { useTechnicianAccount, type TechnicianAccountData } from '@/app/technician/use-technician-data';

type Technician = { id: string; name: string; email: string; contact?: string | null; status: string };
type ProfileForm = { firstName: string; middleName: string; lastName: string; email: string; contact: string };

function getForm(technician: Technician): ProfileForm {
  const parts = technician.name.trim().split(/\s+/);
  const firstName = parts.shift() || '';
  const lastName = parts.pop() || '';
  return {
    firstName,
    middleName: parts.join(' '),
    lastName,
    email: technician.email,
    contact: technician.contact || '',
  };
}

export default function TechnicianProfilePage() {
  const queryClient = useQueryClient();
  const technicianQuery = useTechnicianAccount();
  const technician = (technicianQuery.data as Technician | undefined) ?? null;
  const isProfileLoading = technicianQuery.isLoading && !technician;
  const [formOverride, setFormOverride] = useState<ProfileForm | null>(null);
  const form = formOverride ?? (technician ? getForm(technician) : null);
  const [isEditing, setIsEditing] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});

  function updateField(field: keyof ProfileForm, value: string) {
    setFormOverride((current) => {
      const base = current ?? (technician ? getForm(technician) : null);
      return base ? { ...base, [field]: value } : null;
    });
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!technician || !form) return;
    setIsSaving(true);
    setError('');
    const name = [form.firstName, form.middleName, form.lastName].filter(Boolean).join(' ');
    const response = await fetch('/api/technician/account', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email: form.email, contact: form.contact }),
    });
    const result = await response.json();
    if (!response.ok || !result.data) {
      setError(result.error || 'Unable to save profile details.');
      setIsSaving(false);
      return;
    }
    queryClient.setQueryData<TechnicianAccountData>(['technician-account'], (current) => ({ ...(current || {}), ...result.data }));
    setFormOverride(null);
    setIsEditing(false);
    setIsSaving(false);
  }

  async function handleSignOut() {
    await signOut({ redirect: false });
    window.location.assign('/login');
  }

  if (isProfileLoading) {
    return (
      <PortalShell role="technician">
        <div className="min-h-[calc(100dvh-4rem)] bg-white">
          <section className="border-b border-slate-100 px-5 pb-9 pt-11 text-center sm:px-8">
            <span className="mx-auto grid h-24 w-24 animate-pulse place-items-center rounded-full bg-[#2161e8]/20" />
            <span className="mx-auto mt-5 block h-7 w-40 animate-pulse rounded-md bg-slate-200" />
            <span className="mx-auto mt-2 block h-5 w-24 animate-pulse rounded bg-blue-100" />
            <span className="mx-auto mt-2 block h-4 w-32 animate-pulse rounded bg-slate-100" />
          </section>
          <div className="mx-auto max-w-7xl divide-y divide-slate-100 px-5 sm:px-8 lg:px-10">
            <div className="py-5"><span className="block h-5 w-36 animate-pulse rounded bg-slate-200" /></div>
            <div className="py-5"><span className="block h-5 w-40 animate-pulse rounded bg-slate-200" /></div>
          </div>
        </div>
      </PortalShell>
    );
  }

  if (!technician || !form) {
    return <PortalShell role="technician"><div className="p-6 text-sm text-red-600">{error || (technicianQuery.error ? 'Unable to load profile details.' : 'Profile unavailable.')}</div></PortalShell>;
  }

  const displayName = formatPersonName(technician.name);
  const initials = displayName.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (values.newPassword !== values.confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    const response = await fetch('/api/account/password', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword: values.currentPassword, newPassword: values.newPassword }) });
    const result = await response.json();
    if (!response.ok) {
      setError(result.error || 'Unable to change password.');
      return;
    }
    setIsChangingPassword(false);
  }

  if (isEditing) {
    const fieldClass =
      'mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 text-sm text-slate-900 outline-none transition focus:border-[#2166f3] focus:bg-white focus:ring-2 focus:ring-blue-100';
    return (
      <PortalShell role="technician">
        <div className="flex h-[calc(100svh-4rem)] flex-col overflow-hidden bg-[#eef4fb] lg:h-auto lg:min-h-screen">
          <header
            style={{ height: 76, minHeight: 76 }}
            className="flex shrink-0 items-center gap-3 bg-gradient-to-r from-[#1240ad] via-[#1940a4] to-[#1d3c8e] px-4 py-3 text-white shadow-md shadow-blue-950/20 sm:px-8 lg:px-10"
          >
            <button
              type="button"
              onClick={() => {
                setIsEditing(false);
                setError('');
              }}
              aria-label="Back to profile"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/15 bg-white/10 transition-colors duration-150 hover:bg-white/20"
            >
              <ArrowLeft size={19} />
            </button>
            <h1 className="text-lg font-bold leading-tight sm:text-xl">Profile details</h1>
          </header>

          <div className="scrollbar-hidden min-h-0 flex-1 overflow-y-auto px-4 py-6 pb-24 sm:px-8 lg:px-10 lg:py-10">
            <form
              onSubmit={saveProfile}
              className="mx-auto w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
            >
              <div className="flex items-center gap-4 rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[#2166f3] text-lg font-bold text-white shadow-xs">
                  {initials}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-base font-bold text-slate-950">{displayName}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-[#2166f3]">
                      {technician.id}
                    </span>
                    <span className="text-xs font-medium text-slate-500">Sky-Tech Technician</span>
                  </div>
                </div>
              </div>

              <div className="mt-6 space-y-4">
                <label className="block">
                  <span className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <span>Email address</span>
                    <span className="text-[10px] font-medium normal-case tracking-normal text-slate-400">Read-only</span>
                  </span>
                  <input
                    required
                    type="email"
                    value={form.email}
                    readOnly
                    tabIndex={-1}
                    className="mt-1.5 h-11 w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100/80 px-3.5 text-sm text-slate-500 outline-none"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Contact number</span>
                  <input
                    required
                    value={form.contact}
                    onChange={(event) => updateField('contact', event.target.value)}
                    className={fieldClass}
                  />
                </label>

                <div className="grid gap-4 sm:grid-cols-3">
                  <label className="block">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">First name</span>
                    <input
                      required
                      value={form.firstName}
                      onChange={(event) => updateField('firstName', event.target.value)}
                      className={fieldClass}
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Middle name</span>
                    <input
                      value={form.middleName}
                      onChange={(event) => updateField('middleName', event.target.value)}
                      className={fieldClass}
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Last name</span>
                    <input
                      required
                      value={form.lastName}
                      onChange={(event) => updateField('lastName', event.target.value)}
                      className={fieldClass}
                    />
                  </label>
                </div>
              </div>

              {error ? (
                <p
                  role="alert"
                  className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
                >
                  {error}
                </p>
              ) : null}

              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(false);
                    setError('');
                  }}
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 sm:w-auto sm:flex-1"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="h-12 w-full rounded-xl bg-[#2166f3] px-5 text-sm font-bold text-white shadow-sm shadow-blue-500/25 transition-colors hover:bg-[#1d57d6] disabled:opacity-60 sm:w-auto sm:flex-[1.5]"
                >
                  {isSaving ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </PortalShell>
    );
  }

  if (isChangingPassword) {
    return (
      <PortalShell role="technician">
        <div className="flex h-[calc(100svh-4rem)] flex-col overflow-hidden bg-[#eef4fb] lg:h-auto lg:min-h-screen">
          <header
            style={{ height: 76, minHeight: 76 }}
            className="flex shrink-0 items-center gap-3 bg-gradient-to-r from-[#1240ad] via-[#1940a4] to-[#1d3c8e] px-4 py-3 text-white shadow-md shadow-blue-950/20 sm:px-8 lg:px-10"
          >
            <button
              type="button"
              onClick={() => {
                setIsChangingPassword(false);
                setError('');
              }}
              aria-label="Back to profile"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/15 bg-white/10 transition-colors duration-150 hover:bg-white/20"
            >
              <ArrowLeft size={19} />
            </button>
            <h1 className="text-lg font-bold leading-tight sm:text-xl">Change password</h1>
          </header>

          <div className="scrollbar-hidden min-h-0 flex-1 overflow-y-auto px-4 py-6 pb-24 sm:px-8 lg:px-10 lg:py-10">
            <form
              onSubmit={changePassword}
              className="mx-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
            >
              <div className="flex items-center gap-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-blue-50 text-[#2166f3]">
                  <LockKeyhole size={24} />
                </span>
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-slate-950">Update your password</h2>
                  <p className="mt-0.5 text-xs text-slate-500">Keep your Sky-Tech technician account secure.</p>
                </div>
              </div>

              <div className="mt-6 space-y-4">
                {[
                  ['currentPassword', 'Current password', 'Enter current password'],
                  ['newPassword', 'New password', 'At least 8 characters'],
                  ['confirmPassword', 'Confirm new password', 'Re-enter new password'],
                ].map(([name, label, placeholder]) => {
                  const isVisible = visiblePasswords[name];
                  return (
                    <label key={name} className="block">
                      <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</span>
                      <div className="relative mt-2 flex h-12 items-center rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 transition focus-within:border-[#2166f3] focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-100">
                        <input
                          required
                          minLength={name === 'currentPassword' ? undefined : 8}
                          type={isVisible ? 'text' : 'password'}
                          name={name}
                          placeholder={placeholder}
                          className="min-w-0 flex-1 border-0 bg-transparent pr-8 text-sm text-slate-900 outline-none placeholder:text-slate-400"
                        />
                        <button
                          type="button"
                          onClick={() => setVisiblePasswords((current) => ({ ...current, [name]: !isVisible }))}
                          aria-label={isVisible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
                          className="rounded-lg p-1 text-slate-400 transition-colors hover:text-[#2166f3]"
                        >
                          {isVisible ? <EyeOff size={17} /> : <Eye size={17} />}
                        </button>
                      </div>
                    </label>
                  );
                })}
              </div>

              <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50/60 p-3.5 text-xs leading-relaxed text-slate-600">
                <p className="font-semibold text-slate-700">Password requirements</p>
                <p className="mt-1">• Minimum of 8 characters</p>
                <p>• New password and confirmation must match</p>
              </div>

              {error ? (
                <p
                  role="alert"
                  className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
                >
                  {error}
                </p>
              ) : null}

              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setIsChangingPassword(false);
                    setError('');
                  }}
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 sm:w-auto sm:flex-1"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-12 w-full rounded-xl bg-[#2166f3] px-5 text-sm font-bold text-white shadow-sm shadow-blue-500/25 transition-colors hover:bg-[#1d57d6] sm:w-auto sm:flex-[1.5]"
                >
                  Change password
                </button>
              </div>
            </form>
          </div>
        </div>
      </PortalShell>
    );
  }

  return <PortalShell role="technician">
    <div className="min-h-screen bg-white">
      <section className="border-b border-slate-100 px-5 pb-9 pt-11 text-center sm:px-8">
        <span className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-[#2161e8] text-3xl font-bold text-white">{initials}</span>
        <h1 className="mt-5 text-2xl font-bold text-[#24417e]">{displayName}</h1>
        <p className="mt-1 text-lg font-bold text-[#2161e8]">{technician.id}</p>
        <p className="mt-1 text-sm text-slate-500">Sky-Tech Technician</p>
      </section>
      <main className="mx-auto max-w-7xl">
        <section>
          <button onClick={() => setIsEditing(true)} className="flex w-full items-center gap-4 border-b border-slate-100 px-5 py-5 text-left text-base text-slate-600 transition-colors duration-150 hover:bg-slate-50 sm:px-8 lg:px-10"><UserRound size={21} /><span className="flex-1">Profile details</span><ChevronRight size={18} /></button>
          <button onClick={() => { setError(''); setIsChangingPassword(true); }} className="flex w-full items-center gap-4 border-b border-slate-100 px-5 py-5 text-left text-base text-slate-600 transition-colors duration-150 hover:bg-slate-50 sm:px-8 lg:px-10"><LockKeyhole size={21} /><span className="flex-1">Change password</span><ChevronRight size={18} /></button>
        </section>
        <div className="px-5 pb-32 pt-7 sm:px-8 lg:px-10"><button onClick={handleSignOut} className="w-full rounded-2xl border border-red-200 bg-red-50 py-4 text-base font-bold text-red-600 transition-colors duration-150 hover:bg-red-100">Sign Out</button></div>
      </main>
    </div>
  </PortalShell>;
}
