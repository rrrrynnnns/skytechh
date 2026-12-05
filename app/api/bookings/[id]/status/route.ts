import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { requireRole } from '@/app/lib/api';

function parseBookingAddress(address: string) {
  const parts = address.split(',').map((part) => part.trim());
  const lastPart = parts[4] || '';
  const zipMatch = lastPart.match(/\b\d{4}\b/);
  return {
    street: parts[0] || address,
    barangay: parts[1] || '',
    city: parts[2] || '',
    province: parts[3] || '',
    zipCode: zipMatch ? zipMatch[0] : lastPart,
  };
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const access = await requireRole(['admin']);
  if (access.response) return access.response;

  const { id } = await context.params;
  const { status } = await request.json();

  try {
    const existingBooking = await prisma.booking.findUnique({ where: { id } });
    if (!existingBooking) {
      return NextResponse.json({ data: null, error: 'Booking not found.' }, { status: 404 });
    }
    if (existingBooking.status !== 'Pending' && status !== existingBooking.status) {
      return NextResponse.json(
        { data: null, error: 'Booking status is already finalized and cannot be changed.' },
        { status: 400 },
      );
    }

    const passwordHash = status === 'Approved' ? await bcrypt.hash('user123', 10) : null;

    const result = await prisma.$transaction(async (transaction) => {
      const updatedBooking = await transaction.booking.update({
        where: { id },
        data: { status },
      });

      let createdSubscriber = null;
      if (status === 'Approved') {
        const existingSubscriber = await transaction.subscriber.findFirst({
          where: { email: updatedBooking.email },
          select: { id: true },
        });

        if (!existingSubscriber) {
          const latestSubscriber = await transaction.subscriber.findFirst({
            where: { id: { startsWith: '1' } },
            orderBy: { id: 'desc' },
            select: { id: true },
          });
          const highestId = latestSubscriber && /^\d{9}$/.test(latestSubscriber.id)
            ? Number(latestSubscriber.id)
            : 100000000;
          const subscriberId = String(highestId + 1);
          const normalizedPlan = String(updatedBooking.plan).replace(/\s+/g, '_').replace(/_Mbps$/, 'Mbps');
          const parsedAddress = parseBookingAddress(updatedBooking.address);

          createdSubscriber = await transaction.subscriber.create({
            data: {
              id: subscriberId,
              name: updatedBooking.name,
              email: updatedBooking.email,
              contact: updatedBooking.contact,
              address: updatedBooking.address,
              province: parsedAddress.province || null,
              city: parsedAddress.city || null,
              barangay: parsedAddress.barangay || null,
              street: parsedAddress.street || null,
              zipCode: parsedAddress.zipCode || null,
              plan: normalizedPlan as 'Fiber_25Mbps' | 'Fiber_50Mbps' | 'Fiber_100Mbps',
              status: 'Active',
              connectionDate: new Date(),
            },
          });

          const existingUser = await transaction.user.findUnique({
            where: { email: updatedBooking.email },
            select: { id: true },
          });
          if (!existingUser && passwordHash) {
            await transaction.user.create({
              data: {
                id: `USR-${subscriberId}`,
                name: updatedBooking.name,
                email: updatedBooking.email,
                password: passwordHash,
                role: 'subscriber',
                subscriberId,
              },
            });
          }
        }
      }

      return { booking: updatedBooking, subscriber: createdSubscriber };
    });

    return NextResponse.json({ data: result.booking, subscriber: result.subscriber, error: null });
  } catch (error) {
    return NextResponse.json(
      { data: null, error: error instanceof Error ? error.message : 'Unable to update booking status.' },
      { status: 500 },
    );
  }
}
