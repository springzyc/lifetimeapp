import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyOtp } from '@/lib/sms/aliyun';
import { signToken, setSessionCookie } from '@/lib/auth/jwt';

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '请求格式错误' }, { status: 400 });
  }
  const { phone, code } = body;

  const phoneRegex = /^1[3-9]\d{9}$/;
  if (!phone || !phoneRegex.test(phone as string)) {
    return NextResponse.json({ error: '手机号格式不正确' }, { status: 400 });
  }
  if (!code || !/^\d{6}$/.test(String(code))) {
    return NextResponse.json({ error: '验证码格式不正确' }, { status: 400 });
  }

  const valid = await verifyOtp(phone as string, String(code));
  if (!valid) {
    return NextResponse.json({ error: '验证码错误或已过期' }, { status: 401 });
  }

  const user = await prisma.user.upsert({
    where: { phone: phone as string },
    update: {},
    create: { phone: phone as string },
  });

  const token = await signToken({ userId: user.id, phone: user.phone ?? undefined });
  const opts = setSessionCookie(token);

  const res = NextResponse.json({ user: { id: user.id, phone: user.phone } });
  res.cookies.set(opts.name, opts.value, opts);
  return res;
}
