import { NextResponse } from 'next/server';
import { clearSessionCookie } from '@/lib/auth/jwt';

export async function POST() {
  const res = NextResponse.json({ ok: true });
  const opts = clearSessionCookie();
  res.cookies.set(opts.name, opts.value, {
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    maxAge: opts.maxAge,
    path: opts.path,
  });
  return res;
}
