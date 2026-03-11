import { NextRequest, NextResponse } from 'next/server';
import { sendOtp } from '@/lib/sms/aliyun';

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: '请求格式错误' }, { status: 400 });
  }
  const { phone } = body;

  const phoneRegex = /^1[3-9]\d{9}$/;
  if (!phone || !phoneRegex.test(phone as string)) {
    return NextResponse.json({ error: '手机号格式不正确' }, { status: 400 });
  }

  const result = await sendOtp(phone as string);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 429 });
  }
  // In development, return the OTP code directly for easy testing
  return NextResponse.json(
    process.env.NODE_ENV === 'development'
      ? { ok: true, devCode: result.code }
      : { ok: true }
  );
}
