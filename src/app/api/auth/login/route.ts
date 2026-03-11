import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyPassword } from '@/lib/auth/password';
import { signToken, setSessionCookie } from '@/lib/auth/jwt';

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '请求格式错误' }, { status: 400 });
  }
  const { email, password } = body;

  if (!email || !password) {
    return NextResponse.json({ error: '请输入邮箱和密码' }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { email: email as string } });
  if (!user || !user.passwordHash) {
    return NextResponse.json({ error: '邮箱或密码错误' }, { status: 401 });
  }

  const ok = await verifyPassword(password as string, user.passwordHash);
  if (!ok) return NextResponse.json({ error: '邮箱或密码错误' }, { status: 401 });

  const token = await signToken({ userId: user.id, email: user.email ?? undefined });
  const opts = setSessionCookie(token);

  const res = NextResponse.json({ user: { id: user.id, email: user.email } });
  res.cookies.set(opts.name, opts.value, opts);
  return res;
}
