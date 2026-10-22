import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET(req: NextRequest) {
  const auth = req.headers.get('authorization');
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const [deletedOtp, deletedInvites] = await Promise.all([
    prisma.otpCode.deleteMany({ where: { expiresAt: { lt: new Date() } } }),
    prisma.intersectionInvite.deleteMany({ where: { expiresAt: { lt: new Date() } } }),
  ]);
  return NextResponse.json({
    deletedOtp: deletedOtp.count,
    deletedInvites: deletedInvites.count,
  });
}
