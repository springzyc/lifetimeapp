import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { hashPassword, validatePassword } from '@/lib/auth/password';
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
    return NextResponse.json({ error: '邮箱和密码不能为空' }, { status: 400 });
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email as string)) {
    return NextResponse.json({ error: '邮箱格式不正确' }, { status: 400 });
  }
  const pwError = validatePassword(password as string);
  if (pwError) return NextResponse.json({ error: pwError }, { status: 400 });

  const existing = await prisma.user.findUnique({ where: { email: email as string } });
  if (existing) return NextResponse.json({ error: '该邮箱已注册' }, { status: 409 });

  const passwordHash = await hashPassword(password as string);
  const user = await prisma.user.create({ data: { email: email as string, passwordHash } });

  const token = await signToken({ userId: user.id, email: user.email ?? undefined });
  const opts = setSessionCookie(token);

  const res = NextResponse.json({ user: { id: user.id, email: user.email } });
  res.cookies.set(opts.name, opts.value, opts);
  return res;
}
