import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionUser } from '@/lib/auth/jwt';
import { SERVER_AUTH_GATE } from '@/lib/featureGate';

function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I/O/0/1 to avoid confusion
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

type CompactNode = { city: string; cityEn: string; year: number; lat: number; lng: number };

function compressNodes(nodes: Record<string, unknown>[]): CompactNode[] {
  return nodes.map((n) => ({
    city: String(n.city ?? '').slice(0, 50),
    cityEn: String(n.cityEn ?? '').slice(0, 50),
    year: Number(n.year),
    lat: Number(n.lat),
    lng: Number(n.lng),
  }));
}

export async function POST(req: NextRequest) {
  if (SERVER_AUTH_GATE) {
    const session = await getSessionUser();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { nodes } = await req.json();
  if (!Array.isArray(nodes) || nodes.length < 2) {
    return NextResponse.json({ error: 'Need at least 2 nodes' }, { status: 400 });
  }

  const code = generateCode();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60_000); // 24h TTL

  await prisma.intersectionInvite.create({
    data: { code, nodesSummary: compressNodes(nodes), expiresAt },
  });

  return NextResponse.json({ code });
}
