import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/jwt';
import { prisma } from '@/lib/db';

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ user: null });

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, phone: true, createdAt: true },
  });
  return NextResponse.json({ user });
}
