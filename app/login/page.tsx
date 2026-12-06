'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { getSession, signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { DEMO_ACCOUNTS } from '@/app/lib/demo-accounts';

type LoginProps = {
  onBooking: () => void;
  onBack?: () => void;
};

type MaintenanceNotice = {
  category?: string;
  impact?: string;
  title?: string;
  description?: string;
  startsAt?: string | null;
  restoresAt?: string | null;
};

function Icon({ name, size = 19 }: { name: 'wifi' | 'mail' | 'lock' | 'eye' | 'eyeOff' | 'arrow' | 'user' | 'wrench' | 'shield' | 'alert'; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  if (name === 'wifi') return <svg {...common}><path d="M2.5 8.5a15.5 15.5 0 0 1 19 0M5.5 12a10.7 10.7 0 0 1 13 0M8.8 15.5a5.8 5.8 0 0 1 6.4 0" /><circle cx="12" cy="19" r="1" fill="currentColor" stroke="none" /></svg>;
  if (name === 'mail') return <svg {...common}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></svg>;
  if (name === 'lock') return <svg {...common}><rect x="5" y="10" width="14" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>;
  if (name === 'eye' || name === 'eyeOff') return <svg {...common}>{name === 'eye' ? <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" /><circle cx="12" cy="12" r="2.5" /></> : <><path d="m3 3 18 18M10.6 6.2A10.5 10.5 0 0 1 12 6c6.5 0 10 6 10 6a18 18 0 0 1-3.1 3.7M6.2 6.3C3.4 8.1 2 12 2 12s3.5 6 10 6a9.8 9.8 0 0 0 3.2-.5" /></>}</svg>;
  if (name === 'arrow') return <svg {...common}><path d="M5 12h13M13 6l6 6-6 6" /></svg>;
  if (name === 'user') return <svg {...common}><circle cx="12" cy="8" r="3" /><path d="M5 20a7 7 0 0 1 14 0" /></svg>;
  if (name === 'wrench') return <svg {...common}><path d="m14.7 6.3 3-3a5 5 0 0 0-6.4 6.4l-7.8 7.8a2 2 0 0 0 2.8 2.8l7.8-7.8a5 5 0 0 0 6.4-6.4l-3 3-2.8-.8-.8-2.8Z" /></svg>;
  if (name === 'shield') return <svg {...common}><path d="M12 3 20 6v5c0 5-3.4 8.2-8 10-4.6-1.8-8-5-8-10V6l8-3Z" /><path d="m8.5 12 2.3 2.3 4.8-4.8" /></svg>;
  return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></svg>;
}

export function Login({ onBooking }: LoginProps) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isRecoveryOpen, setIsRecoveryOpen] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoverySent, setRecoverySent] = useState(false);
  const [recoveryError, setRecoveryError] = useState('');
  const [isSendingRecovery, setIsSendingRecovery] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [maintenanceNotice, setMaintenanceNotice] = useState<MaintenanceNotice | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMaintenanceNotice(null);
        setIsRecoveryOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  async function loginAs(nextEmail: string, nextPassword: string) {
    setError('');
    setMaintenanceNotice(null);
    setIsSigningIn(true);
    const result = await signIn('credentials', { email: nextEmail, password: nextPassword, redirect: false });
    if (result?.error) {
      if (result.error === 'AccessDenied') {
        try {
          const statusResponse = await fetch('/api/maintenance/status', { cache: 'no-store' });
          const statusResult = await statusResponse.json();
          const maintenance = statusResult?.data;
          if (maintenance?.enabled) {
            setMaintenanceNotice(maintenance);
            setIsSigningIn(false);
            return;
          }
        } catch {
          // Fall through to fallback maintenance notice
        }
        setMaintenanceNotice({
          title: 'System Maintenance Active',
          impact: 'Portal Access Temporarily Paused',
          description: 'Portal login is currently locked while we perform system maintenance. Please try again later.',
        });
        setIsSigningIn(false);
        return;
      }
      setError('The email or password you entered is incorrect.');
      setIsSigningIn(false);
      return;
    }
    const session = await getSession();
    const sessionRole = (session?.user as { role?: 'admin' | 'technician' | 'subscriber' } | undefined)?.role;
    const normalizedEmail = nextEmail.trim().toLowerCase();
    const account = Object.values(DEMO_ACCOUNTS).find((item) => item.email === normalizedEmail);
    const role = sessionRole || account?.role || (normalizedEmail.startsWith('admin') ? 'admin' : normalizedEmail.startsWith('tech') ? 'technician' : 'subscriber');
    router.replace(role === 'admin' ? '/admin/dashboard' : role === 'technician' ? '/technician/my-tasks' : '/subscriber/my-account');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await loginAs(email, password);
  }

  async function submitRecovery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRecoveryError('');
    setIsSendingRecovery(true);
    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: recoveryEmail }),
      });
      const result = await response.json();
      if (!response.ok) {
        setRecoveryError(result.error || 'Unable to send the reset link.');
        return;
      }
      setRecoverySent(true);
    } catch {
      setRecoveryError('Unable to send the reset link. Please try again.');
    } finally {
      setIsSendingRecovery(false);
    }
  }

  return (
    <main className="relative flex min-h-screen overflow-hidden bg-[#071329] px-4 py-6 text-slate-900 sm:px-8 sm:py-8">
      <div className="pointer-events-none absolute inset-0 opacity-30" style={{ backgroundImage: 'linear-gradient(rgba(94,145,255,.08) 1px, transparent 1px), linear-gradient(90deg, rgba(94,145,255,.08) 1px, transparent 1px)', backgroundSize: '54px 54px' }} />
      <div className="pointer-events-none absolute -left-40 -top-40 h-[32rem] w-[32rem] rounded-full bg-blue-600/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-48 -right-32 h-[32rem] w-[32rem] rounded-full bg-indigo-600/20 blur-3xl" />
      <svg className="pointer-events-none absolute inset-0 hidden h-full w-full opacity-50 lg:block" viewBox="0 0 1440 900" preserveAspectRatio="none" aria-hidden="true"><path d="M-40 720C230 560 290 820 530 650S840 210 1120 390s190 80 360-40" stroke="#2563eb" strokeOpacity=".25" strokeWidth="2" fill="none" /><path d="M-20 170C280 370 380 40 650 230s370 420 800 250" stroke="#7896e8" strokeOpacity=".18" strokeWidth="1.5" strokeDasharray="8 12" fill="none" /><circle cx="530" cy="650" r="5" fill="#60a5fa" /><circle cx="1120" cy="390" r="5" fill="#818cf8" /><circle cx="650" cy="230" r="4" fill="#60a5fa" /></svg>

      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col">
        <header className="fixed inset-x-0 top-0 z-40 border-b border-white/10 bg-[#071329]/90 backdrop-blur-md"><Link href="/landing-page" className="mx-auto flex w-full max-w-7xl items-center gap-3 px-4 py-3 text-white sm:px-8 lg:px-10" aria-label="Return to Sky-Tech landing page"><img src="/sky-tech-logo.png" alt="Sky-Tech logo" className="h-11 w-11 rounded-full object-cover object-center" /><span><span className="block text-lg font-black tracking-tight">Sky-Tech</span><span className="block text-[9px] font-bold uppercase tracking-[.18em] text-sky-400">Home Fiber</span></span></Link></header>
        <div className="flex flex-1 items-center justify-center py-20 sm:py-24">
          <section className="w-full max-w-[460px] rounded-3xl border border-white/70 bg-white px-5 py-7 shadow-2xl shadow-black/30 sm:px-10 sm:py-9" aria-labelledby="login-title">
            <div className="text-center"><img src="/sky-tech-logo.png" alt="Sky-Tech logo" className="mx-auto h-16 w-16 rounded-full object-cover object-center shadow-lg shadow-blue-200" /><h1 id="login-title" className="mt-5 text-3xl font-black tracking-tight text-[#071329]">Welcome back</h1><p className="mt-2 text-sm text-slate-500">Sign in to manage your Sky-Tech account.</p></div>
            <form onSubmit={submit} className="mt-8 space-y-5">
              <label htmlFor="email" className="block text-sm font-bold text-slate-700">Email address<div className={`mt-2 flex h-12 items-center overflow-hidden rounded-xl border bg-white px-3 transition focus-within:ring-2 focus-within:ring-blue-100 ${error ? 'border-red-300' : 'border-slate-200 focus-within:border-[#2452c7]'}`}><span className="shrink-0 text-slate-400"><Icon name="mail" /></span><input id="email" name="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" placeholder="you@skytech.net" className="min-w-0 flex-1 appearance-none !border-0 bg-transparent px-3 text-sm text-slate-900 !outline-none !ring-0 !shadow-none placeholder:text-slate-400 focus:!border-0 focus:!outline-none focus:!ring-0 focus:!shadow-none" /></div></label>
              <label htmlFor="password" className="block text-sm font-bold text-slate-700">Password<div className={`mt-2 flex h-12 items-center overflow-hidden rounded-xl border bg-white px-3 transition focus-within:ring-2 focus-within:ring-blue-100 ${error ? 'border-red-300' : 'border-slate-200 focus-within:border-[#2452c7]'}`}><span className="shrink-0 text-slate-400"><Icon name="lock" /></span><input id="password" name="password" type="text" value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" placeholder="Enter your password" className={`min-w-0 flex-1 appearance-none !border-0 bg-transparent px-3 text-sm text-slate-900 !outline-none !ring-0 !shadow-none placeholder:text-slate-400 focus:!border-0 focus:!outline-none focus:!ring-0 focus:!shadow-none ${showPassword ? '' : 'password-mask'}`} /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="shrink-0 !border-0 !bg-transparent !p-1 !shadow-none text-slate-400 transition hover:text-[#2166f3] focus:!border-0 focus:!outline-none focus:!ring-0 focus:!shadow-none"><Icon name={showPassword ? 'eyeOff' : 'eye'} /></button></div></label>
              <div className="flex justify-end"><button type="button" onClick={() => { setRecoveryEmail(email); setRecoverySent(false); setIsRecoveryOpen(true); }} className="text-sm font-bold text-[#2166f3] hover:underline">Forgot password?</button></div>
              {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-700"><Icon name="alert" size={18} /> <span>{error}</span></div>}
              <button type="submit" disabled={isSigningIn} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#2166f3] px-5 text-sm font-bold text-white shadow-lg shadow-blue-500/25 transition hover:bg-[#1d57d6] focus:outline-none focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60">{isSigningIn ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />Signing in...</> : 'Sign in'}</button>
            </form>
            <p className="mt-7 text-center text-sm text-slate-500">New to Sky-Tech? <button type="button" onClick={onBooking} className="font-bold text-[#2166f3] hover:underline">Book now</button></p>
          </section>
        </div>
        <footer className="pb-2 text-center text-xs font-semibold text-blue-100/45">© 2026 Sky-Tech ISP. Secure account access.</footer>
      </div>
      {isRecoveryOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/70 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="recovery-title"
          onMouseDown={() => setIsRecoveryOpen(false)}
        >
          <div
            onMouseDown={(event) => event.stopPropagation()}
            className="w-full max-w-[440px] overflow-hidden rounded-3xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between bg-[#0b1630] px-6 py-4 text-white">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-500/20 text-sky-300">
                  <Icon name={recoverySent ? 'shield' : 'mail'} size={20} />
                </span>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-sky-300">Account Recovery</p>
                  <h2 id="recovery-title" className="text-base font-black tracking-tight">
                    {recoverySent ? 'Check your inbox' : 'Reset your password'}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsRecoveryOpen(false)}
                aria-label="Close password reset dialog"
                className="rounded-lg p-1 text-2xl font-light leading-none text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                &times;
              </button>
            </div>

            {recoverySent ? (
              <div className="px-6 py-7 text-center">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/60">
                  <Icon name="mail" size={26} />
                </span>
                <p className="mt-5 text-sm leading-6 text-slate-500">
                  If an account exists for{' '}
                  <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 font-bold text-slate-800">
                    {recoveryEmail}
                  </span>
                  , we&apos;ve sent a password reset link.
                </p>
                <div className="mt-5 space-y-1.5 rounded-2xl border border-slate-100 bg-slate-50 p-4 text-left text-xs leading-5 text-slate-600">
                  <p className="font-bold text-slate-700">Didn&apos;t receive the email?</p>
                  <p>• Check your spam or promotions folder.</p>
                  <p>• Wait a minute before trying another email address.</p>
                </div>
                <div className="mt-6 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsRecoveryOpen(false)}
                    className="h-12 w-full rounded-xl bg-[#2166f3] text-sm font-bold text-white shadow-sm transition hover:bg-[#1d57d6]"
                  >
                    Back to sign in
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRecoveryError('');
                      setRecoverySent(false);
                    }}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-600 transition hover:bg-slate-50"
                  >
                    Use a different email
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={submitRecovery} className="px-6 py-6">
                <p className="text-sm leading-6 text-slate-500">
                  Enter the email address connected to your Sky-Tech account and we&apos;ll send you a secure recovery
                  link.
                </p>
                <label htmlFor="recovery-email" className="mt-5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Account email
                  <div className="mt-2 flex h-12 items-center rounded-xl border border-slate-200 bg-white px-3 transition focus-within:border-[#2452c7] focus-within:ring-2 focus-within:ring-blue-100">
                    <span className="shrink-0 text-slate-400">
                      <Icon name="mail" size={18} />
                    </span>
                    <input
                      id="recovery-email"
                      type="email"
                      value={recoveryEmail}
                      onChange={(event) => setRecoveryEmail(event.target.value)}
                      required
                      autoFocus
                      placeholder="you@skytech.net"
                      className="min-w-0 flex-1 !border-0 bg-transparent px-3 text-sm font-normal text-slate-900 !outline-none !ring-0 !shadow-none placeholder:text-slate-400 focus:!border-0 focus:!outline-none focus:!ring-0 focus:!shadow-none"
                    />
                  </div>
                </label>
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-2.5 text-xs font-medium text-sky-700">
                  <Icon name="lock" size={14} />
                  <span>For your security, reset links expire after 30 minutes.</span>
                </div>
                {recoveryError && (
                  <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                    {recoveryError}
                  </p>
                )}
                <div className="mt-6 flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsRecoveryOpen(false)}
                    className="h-12 flex-1 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-600 transition hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSendingRecovery}
                    className="flex h-12 flex-[1.5] items-center justify-center gap-2 rounded-xl bg-[#2166f3] text-sm font-bold text-white shadow-sm transition hover:bg-[#1d57d6] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSendingRecovery ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                        Sending...
                      </>
                    ) : (
                      'Send reset link'
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
      {maintenanceNotice && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/70 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="maintenance-notice-title"
          onMouseDown={() => setMaintenanceNotice(null)}
        >
          <div
            onMouseDown={(event) => event.stopPropagation()}
            className="w-full max-w-[460px] overflow-hidden rounded-3xl bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between bg-[#172554] px-6 py-5 text-white">
              <div className="flex items-center gap-3.5">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-400/20 text-amber-300">
                  <Icon name="alert" size={22} />
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-blue-200">Sky-Tech Fiber</p>
                  <h2 id="maintenance-notice-title" className="text-lg font-black tracking-tight">
                    System Maintenance Notice
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMaintenanceNotice(null)}
                aria-label="Exit maintenance notice"
                className="rounded-lg p-1 text-2xl font-light leading-none text-blue-200 transition-colors hover:bg-white/10 hover:text-white"
              >
                &times;
              </button>
            </div>
            <div className="space-y-4 px-6 py-6">
              {maintenanceNotice.impact && (
                <div
                  className={`rounded-xl px-4 py-2 text-center text-xs font-bold ${maintenanceNotice.impact.includes('Disabled')
                    ? 'bg-rose-50 text-rose-700'
                    : 'bg-amber-50 text-amber-800'
                    }`}
                >
                  {maintenanceNotice.impact}
                </div>
              )}
              <div>
                <h3 className="text-base font-bold text-[#071329]">
                  {maintenanceNotice.title || 'Scheduled Network Maintenance'}
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {maintenanceNotice.description ||
                    'Portal login is temporarily paused while we perform scheduled network maintenance.'}
                </p>
              </div>
              <div className="space-y-1.5 rounded-2xl border border-slate-100 bg-slate-50 p-4 text-xs text-slate-600">
                {maintenanceNotice.category && (
                  <p>
                    <span className="font-bold text-slate-700">Category:</span> {maintenanceNotice.category}
                  </p>
                )}
                {maintenanceNotice.startsAt && (
                  <p>
                    <span className="font-bold text-slate-700">Started:</span>{' '}
                    {new Date(maintenanceNotice.startsAt).toLocaleString('en-PH', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </p>
                )}
                <p>
                  <span className="font-bold text-slate-700">Estimated restoration:</span>{' '}
                  {maintenanceNotice.restoresAt
                    ? new Date(maintenanceNotice.restoresAt).toLocaleString('en-PH', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })
                    : 'To be announced'}
                </p>
              </div>
            </div>
            <div className="border-t border-slate-100 bg-slate-50/70 px-6 py-4">
              <button
                type="button"
                onClick={() => setMaintenanceNotice(null)}
                className="h-12 w-full rounded-xl bg-[#2166f3] text-sm font-bold text-white shadow-sm transition hover:bg-[#1d57d6]"
              >
                Exit
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function LoginPage() {
  const router = useRouter();
  return <Login onBooking={() => router.push('/booking')} onBack={() => router.replace('/landing-page')} />;
}
