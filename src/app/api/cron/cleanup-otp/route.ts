import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET() {
  const deleted = await prisma.otpCode.deleteMany({
    where: { expiresAt: { lt: new Date() } },
  });
  return NextResponse.json({ deleted: deleted.count });
}
