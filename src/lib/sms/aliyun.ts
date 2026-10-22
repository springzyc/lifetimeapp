import Dysmsapi from '@alicloud/dysmsapi20170525';
import { SendSmsRequest } from '@alicloud/dysmsapi20170525';
import { $OpenApiUtil } from '@alicloud/openapi-core';
import { prisma } from '@/lib/db';

function createClient(): Dysmsapi {
  const config = new $OpenApiUtil.Config({
    accessKeyId: process.env.ALIYUN_ACCESS_KEY_ID!,
    accessKeySecret: process.env.ALIYUN_ACCESS_KEY_SECRET!,
  });
  config.endpoint = 'dysmsapi.aliyuncs.com';
  return new Dysmsapi(config);
}

function generateOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export async function sendOtp(phone: string): Promise<{ ok: boolean; code?: string; error?: string; rateLimited?: boolean }> {
  // Rate-limit: max 1 OTP per minute per phone
  const recent = await prisma.otpCode.findFirst({
    where: {
      phone,
      createdAt: { gt: new Date(Date.now() - 60_000) },
    },
  });
  if (recent) return { ok: false, rateLimited: true, error: '请60秒后再试' };

  const code = generateOtp();
  const expiresAt = new Date(Date.now() + 5 * 60_000);

  await prisma.otpCode.create({ data: { phone, code, expiresAt } });

  if (process.env.NEXT_PUBLIC_DEV_OTP === 'true') {
    console.log(`[SMS-DEV] OTP for ${phone}: ${code}`);
    return { ok: true, code };
  }

  try {
    const client = createClient();
    const req = new SendSmsRequest({
      phoneNumbers: phone,
      signName: process.env.ALIYUN_SMS_SIGN_NAME!,
      templateCode: process.env.ALIYUN_SMS_TEMPLATE_CODE!,
      templateParam: JSON.stringify({ code }),
    });
    const res = await client.sendSms(req);
    if (res.body?.code !== 'OK') {
      return { ok: false, error: res.body?.message ?? '短信发送失败' };
    }
    return { ok: true };
  } catch (e) {
    console.error('[sms] aliyun error:', e);
    return { ok: false, error: '短信发送失败' };
  }
}

const MAX_OTP_ATTEMPTS = 5;

export async function verifyOtp(phone: string, code: string): Promise<boolean> {
  // Find the latest valid OTP for this phone (don't filter by code yet)
  const otp = await prisma.otpCode.findFirst({
    where: { phone, used: false, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  });
  if (!otp) return false;

  // Increment attempt count first (regardless of whether code matches)
  const updated = await prisma.otpCode.update({
    where: { id: otp.id },
    data: { attempts: { increment: 1 } },
    select: { attempts: true },
  });

  // Too many wrong guesses — invalidate the code
  if (updated.attempts > MAX_OTP_ATTEMPTS) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { used: true } });
    return false;
  }

  if (otp.code !== code) return false;

  // Atomic mark-as-used: only succeeds if still unused (prevents concurrent verify race)
  const { count } = await prisma.otpCode.updateMany({
    where: { id: otp.id, used: false },
    data: { used: true },
  });
  return count === 1;
}
