import NextAuth from 'next-auth';
import { authConfig } from '@/auth.config';

const { auth } = NextAuth(authConfig);

function getRequestOrigin(request: Request, fallbackOrigin: string): string {
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = forwardedHost || request.headers.get('host')?.split(',')[0]?.trim();
  if (!host) return fallbackOrigin;
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const proto = forwardedProto || (host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https');
  return `${proto}://${host}`;
}

export default auth((request) => {
  const pathname = request.nextUrl.pathname;
  const origin = getRequestOrigin(request, request.nextUrl.origin);
  const redirectTo = (path: string) => Response.redirect(new URL(path, origin));

  if (pathname.startsWith('/admin') || pathname === '/dashboard') {
    if (request.auth?.user?.role !== 'admin') return redirectTo('/login');
  }
  if (pathname.startsWith('/technician') || pathname === '/my-tasks') {
    if (request.auth?.user?.role !== 'technician') return redirectTo('/login');
  }
  if (pathname.startsWith('/subscriber') || pathname === '/my-account') {
    if (request.auth?.user?.role !== 'subscriber') return redirectTo('/login');
  }
  if (pathname.startsWith('/shared')) {
    const role = request.auth?.user?.role;
    return redirectTo(
      role === 'subscriber' ? '/subscriber/help' : role === 'technician' ? '/technician/my-tasks' : '/admin/notifications',
    );
  }
});
export const config = { matcher: ['/admin/:path*', '/technician/:path*', '/subscriber/:path*', '/shared/:path*', '/dashboard', '/my-tasks', '/my-account'] };
