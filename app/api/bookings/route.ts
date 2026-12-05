import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

const BOOKING_LOCK_COOKIE = 'skytech_booking_lock';
const IP_COOLDOWN_MS = 60 * 60 * 1000;
const recentBookingIps = new Map<string, number>();

const planValues = ['Fiber_25Mbps', 'Fiber_50Mbps', 'Fiber_100Mbps', 'Fiber_200Mbps', 'Fiber_300Mbps'] as const;
type PlanValue = (typeof planValues)[number];

function normalizePlan(value: unknown): PlanValue | null {
	const normalized = String(value).trim().replace(/\s+/g, '_').replace(/_Mbps$/, 'Mbps');
	return planValues.find((plan) => plan === normalized) ?? null;
}

function getCookieValue(cookieHeader: string | null, name: string): string | null {
	if (!cookieHeader) return null;
	for (const part of cookieHeader.split(';')) {
		const [key, ...rest] = part.trim().split('=');
		if (key === name) return decodeURIComponent(rest.join('='));
	}
	return null;
}

function getClientIp(request: Request): string {
	const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
	return forwarded || request.headers.get('x-real-ip')?.trim() || '';
}

export async function GET() {
	try {
		const bookings = await prisma.booking.findMany({ orderBy: { submittedAt: 'desc' } });
		return NextResponse.json({ data: bookings, error: null });
	} catch (error) {
		return NextResponse.json({ data: null, error: error instanceof Error ? error.message : 'Unable to load bookings.' }, { status: 500 });
	}
}

export async function POST(request: Request) {
	try {
		const body = await request.json();

		if (typeof body.website === 'string' && body.website.trim().length > 0) {
			return NextResponse.json({ data: null, error: 'Invalid booking submission.' }, { status: 400 });
		}

		const lockedBookingId = getCookieValue(request.headers.get('cookie'), BOOKING_LOCK_COOKIE);
		if (lockedBookingId) {
			const existingLocked = await prisma.booking.findUnique({
				where: { id: lockedBookingId },
				select: { id: true },
			});
			if (existingLocked) {
				return NextResponse.json(
					{ data: null, error: 'Only one booking request is allowed per device.' },
					{ status: 429 },
				);
			}
		}

		const clientIp = getClientIp(request);
		const isLocalIp = !clientIp || clientIp === '127.0.0.1' || clientIp === '::1';
		if (!isLocalIp) {
			const lastSubmittedAt = recentBookingIps.get(clientIp);
			if (lastSubmittedAt && Date.now() - lastSubmittedAt < IP_COOLDOWN_MS) {
				return NextResponse.json(
					{ data: null, error: 'A booking request was already submitted from this network recently. Please try again later.' },
					{ status: 429 },
				);
			}
		}

		if (!body.name || !body.email || !body.contact || !body.address || !body.plan || !body.preferredDate) {
			return NextResponse.json({ data: null, error: 'Name, email, contact, address, plan, and preferred date are required.' }, { status: 400 });
		}

		const email = String(body.email).trim();
		const contact = String(body.contact).trim();
		const duplicateBooking = await prisma.booking.findFirst({
			where: {
				status: { in: ['Pending', 'Approved'] },
				OR: [
					{ email: { equals: email, mode: 'insensitive' } },
					{ contact },
				],
			},
			select: { id: true },
		});
		if (duplicateBooking) {
			return NextResponse.json(
				{ data: null, error: 'A booking with this email or contact number has already been submitted.' },
				{ status: 409 },
			);
		}

		const plan = normalizePlan(body.plan);
		if (!plan) {
			return NextResponse.json({ data: null, error: 'The selected internet plan is not supported.' }, { status: 400 });
		}
		const existingBookings = await prisma.booking.findMany({ select: { id: true } });
		const numericIds = existingBookings
			.map(({ id }) => Number(id))
			.filter((id) => Number.isSafeInteger(id) && id >= 1000000001);
		const nextId = numericIds.length ? Math.max(...numericIds) + 1 : 1000000001;
		const booking = await prisma.booking.create({ data: { id: String(nextId), name: body.name, email, contact, address: body.address, plan, preferredDate: new Date(body.preferredDate), status: 'Pending', notes: body.message || null } });
		if (!isLocalIp) recentBookingIps.set(clientIp, Date.now());

		const response = NextResponse.json({ data: booking, error: null }, { status: 201 });
		response.cookies.set(BOOKING_LOCK_COOKIE, booking.id, {
			httpOnly: true,
			sameSite: 'lax',
			path: '/',
			maxAge: 60 * 60 * 24 * 365,
		});
		return response;
	} catch (error) {
		return NextResponse.json({ data: null, error: error instanceof Error ? error.message : 'Unable to create booking.' }, { status: 500 });
	}
}
