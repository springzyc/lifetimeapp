import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { getSessionUser } from '@/lib/auth/jwt';
import { SERVER_AUTH_GATE } from '@/lib/featureGate';

/** Directory where uploaded files are stored (project root / uploads). */
const UPLOADS_DIR = path.join(process.cwd(), 'uploads');

/** Map server-validated MIME type to safe file extension. */
const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
};

/**
 * POST /api/upload
 * Accepts multipart/form-data with a single `file` field.
 * Returns { url } pointing to the served file.
 */
export async function POST(req: NextRequest) {
  if (SERVER_AUTH_GATE) {
    const session = await getSessionUser();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const formData = await req.formData();
  const file = formData.get('file') as File | null;

  if (!file || !file.type.startsWith('image/')) {
    return NextResponse.json({ error: 'No valid image file' }, { status: 400 });
  }

  // Limit to 5 MB
  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: 'File too large (max 5MB)' }, { status: 400 });
  }

  // Derive extension from server-validated MIME type, not client-supplied filename
  const ext = MIME_TO_EXT[file.type] ?? 'jpg';
  const safeName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;

  await mkdir(UPLOADS_DIR, { recursive: true });
  const buf = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(UPLOADS_DIR, safeName), buf);

  return NextResponse.json({ url: `/api/uploads/${safeName}` });
}
