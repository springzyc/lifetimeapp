import { NextRequest, NextResponse } from 'next/server';
import { sendOtp } from '@/lib/sms/aliyun';

export async function POST(req: NextRequest) {
  const { phone } = await req.json();

  const phoneRegex = /^1[3-9]\d{9}$/;
  if (!phone || !phoneRegex.test(phone as string)) {
    return NextResponse.json({ error: '手机号格式不正确' }, { status: 400 });
  }

  const result = await sendOtp(phone as string);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 429 });
  }
  return NextResponse.json({ ok: true });
}
