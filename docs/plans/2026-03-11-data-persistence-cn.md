# 数据持久化（中文区）Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 为中文区用户实现完整的账号体系与数据持久化，支持邮箱注册/登录、手机号+短信验证码登录，用户的人生地图（节点、记忆、分支）自动保存到 PostgreSQL 数据库。

**Architecture:** Next.js API Routes 作为 BFF，Prisma ORM 对接 PostgreSQL，JWT（httpOnly Cookie）管理会话。认证支持两种方式：邮箱+密码、手机号+短信OTP（阿里云短信服务）。数据层按 `users → life_maps → era_nodes / memories / branches` 三层结构组织，前端 Zustand store 在数据变更后自动 debounce 触发保存。

**Tech Stack:** Prisma 6, PostgreSQL 16, bcryptjs, jose (JWT), 阿里云短信SDK (@alicloud/dysmsapi20170525)

---

## 数据库结构概览

```
users
  id, email, phone, password_hash, created_at, updated_at

life_maps
  id, user_id, birth_year, birth_city, birth_city_en, current_city, current_city_en, locale, created_at, updated_at

era_nodes
  id, life_map_id, external_id, title, title_en, description, description_en,
  year, user_age, city, city_en, lat, lng, category, importance, emotional_tone,
  is_user_added, created_at

connections
  id, life_map_id, from_node_id, to_node_id, type, strength

memories
  id, life_map_id, title, title_en, description, description_en,
  year, user_age, city, city_en, lat, lng, category, importance, emotional_tone,
  image_url, created_at

branches
  id, life_map_id, type, title, title_en, hypothesis, anchor_year,
  is_visible, created_at

branch_nodes
  id, branch_id, external_id, title, title_en, description, description_en,
  year, city, city_en, lat, lng, category, is_ghost
```

---

## 双方案对比（供参考）

| 维度 | 中文区方案（本计划） | 国际区方案（后续） |
|------|---------------------|-----------------|
| 认证 | JWT + 邮箱/手机OTP | Supabase Auth |
| 数据库 | PostgreSQL + Prisma | Supabase (PostgreSQL) |
| 短信 | 阿里云短信 | Twilio / 无 |
| 部署 | 阿里云ECS / 国内VPS | Vercel + Supabase |
| 合规 | 符合国内数据驻留 | GDPR |

---

## Task 1: 安装依赖 & 配置 Prisma

**Files:**
- Create: `prisma/schema.prisma`
- Modify: `package.json`
- Create: `.env.local` (新增字段)

**Step 1: 安装依赖**

```bash
npm install prisma @prisma/client bcryptjs jose
npm install --save-dev @types/bcryptjs
npm install @alicloud/dysmsapi20170525 @alicloud/openapi-client
```

**Step 2: 初始化 Prisma**

```bash
npx prisma init --datasource-provider postgresql
```

**Step 3: 替换 `prisma/schema.prisma` 内容**

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id           String    @id @default(cuid())
  email        String?   @unique
  phone        String?   @unique
  passwordHash String?   @map("password_hash")
  createdAt    DateTime  @default(now()) @map("created_at")
  updatedAt    DateTime  @updatedAt @map("updated_at")
  lifeMaps     LifeMap[]

  @@map("users")
}

model LifeMap {
  id            String       @id @default(cuid())
  userId        String       @map("user_id")
  birthYear     Int          @map("birth_year")
  birthCity     String       @map("birth_city")
  birthCityEn   String       @map("birth_city_en")
  currentCity   String       @map("current_city")
  currentCityEn String       @map("current_city_en")
  locale        String       @default("zh")
  createdAt     DateTime     @default(now()) @map("created_at")
  updatedAt     DateTime     @updatedAt @map("updated_at")
  user          User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  eraNodes      EraNode[]
  connections   Connection[]
  memories      Memory[]
  branches      Branch[]

  @@map("life_maps")
}

model EraNode {
  id            String   @id @default(cuid())
  lifeMapId     String   @map("life_map_id")
  externalId    String   @map("external_id")
  title         String
  titleEn       String   @map("title_en")
  description   String
  descriptionEn String   @map("description_en")
  year          Int
  userAge       Int      @map("user_age")
  city          String
  cityEn        String   @map("city_en")
  lat           Float
  lng           Float
  category      String
  importance    Int
  emotionalTone String   @map("emotional_tone")
  isUserAdded   Boolean  @default(false) @map("is_user_added")
  createdAt     DateTime @default(now()) @map("created_at")
  lifeMap       LifeMap  @relation(fields: [lifeMapId], references: [id], onDelete: Cascade)

  @@map("era_nodes")
}

model Connection {
  id         String  @id @default(cuid())
  lifeMapId  String  @map("life_map_id")
  externalId String  @map("external_id")
  fromNodeId String  @map("from_node_id")
  toNodeId   String  @map("to_node_id")
  type       String
  strength   Float
  lifeMap    LifeMap @relation(fields: [lifeMapId], references: [id], onDelete: Cascade)

  @@map("connections")
}

model Memory {
  id            String   @id @default(cuid())
  lifeMapId     String   @map("life_map_id")
  title         String
  titleEn       String   @map("title_en")
  description   String
  descriptionEn String   @map("description_en")
  year          Int
  userAge       Int      @map("user_age")
  city          String
  cityEn        String   @map("city_en")
  lat           Float
  lng           Float
  category      String
  importance    Int
  emotionalTone String   @map("emotional_tone")
  imageUrl      String?  @map("image_url")
  createdAt     DateTime @default(now()) @map("created_at")
  lifeMap       LifeMap  @relation(fields: [lifeMapId], references: [id], onDelete: Cascade)

  @@map("memories")
}

model Branch {
  id          String       @id @default(cuid())
  lifeMapId   String       @map("life_map_id")
  type        String
  title       String
  titleEn     String       @map("title_en")
  hypothesis  String
  anchorYear  Int          @map("anchor_year")
  isVisible   Boolean      @default(true) @map("is_visible")
  createdAt   DateTime     @default(now()) @map("created_at")
  lifeMap     LifeMap      @relation(fields: [lifeMapId], references: [id], onDelete: Cascade)
  nodes       BranchNode[]

  @@map("branches")
}

model BranchNode {
  id            String  @id @default(cuid())
  branchId      String  @map("branch_id")
  externalId    String  @map("external_id")
  title         String
  titleEn       String  @map("title_en")
  description   String
  descriptionEn String  @map("description_en")
  year          Int
  city          String
  cityEn        String  @map("city_en")
  lat           Float
  lng           Float
  category      String
  isGhost       Boolean @default(false) @map("is_ghost")
  branch        Branch  @relation(fields: [branchId], references: [id], onDelete: Cascade)

  @@map("branch_nodes")
}

model OtpCode {
  id        String   @id @default(cuid())
  phone     String
  code      String
  expiresAt DateTime @map("expires_at")
  used      Boolean  @default(false)
  createdAt DateTime @default(now()) @map("created_at")

  @@map("otp_codes")
}
```

**Step 4: 在 `.env.local` 追加**

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/lifetimeapp"

# JWT
JWT_SECRET="your-32-char-secret-here"
JWT_EXPIRES_IN="30d"

# 阿里云短信（中文区）
ALIYUN_ACCESS_KEY_ID=""
ALIYUN_ACCESS_KEY_SECRET=""
ALIYUN_SMS_SIGN_NAME="人生地图"
ALIYUN_SMS_TEMPLATE_CODE="SMS_xxxxxxxxx"
```

**Step 5: 生成 Prisma Client & 推送 schema**

```bash
npx prisma generate
npx prisma db push
```

期望输出：`Your database is now in sync with your Prisma schema.`

**Step 6: Commit**

```bash
git add prisma/ package.json package-lock.json
git commit -m "feat: add prisma schema for data persistence"
```

---

## Task 2: Prisma 单例 & JWT 工具

**Files:**
- Create: `src/lib/db.ts`
- Create: `src/lib/auth/jwt.ts`
- Create: `src/lib/auth/password.ts`

**Step 1: `src/lib/db.ts` — Prisma 单例（避免热重载多实例）**

```typescript
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
```

**Step 2: `src/lib/auth/jwt.ts`**

```typescript
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

const SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);
const COOKIE_NAME = 'lifemap_session';

export interface JWTPayload {
  userId: string;
  email?: string;
  phone?: string;
}

export async function signToken(payload: JWTPayload): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(process.env.JWT_EXPIRES_IN ?? '30d')
    .sign(SECRET);
}

export async function verifyToken(token: string): Promise<JWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET);
    return payload as unknown as JWTPayload;
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<JWTPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyToken(token);
}

export function setSessionCookie(token: string): Record<string, string | boolean | number> {
  return {
    name: COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    maxAge: 60 * 60 * 24 * 30, // 30 days
    path: '/',
  };
}

export const COOKIE_NAME_EXPORT = COOKIE_NAME;
```

**Step 3: `src/lib/auth/password.ts`**

```typescript
import bcrypt from 'bcryptjs';

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function validatePassword(password: string): string | null {
  if (password.length < 8) return '密码至少8位';
  if (!/[A-Za-z]/.test(password)) return '密码需包含字母';
  if (!/[0-9]/.test(password)) return '密码需包含数字';
  return null;
}
```

**Step 4: Commit**

```bash
git add src/lib/db.ts src/lib/auth/
git commit -m "feat: add prisma singleton, jwt utils, password utils"
```

---

## Task 3: 短信 OTP 服务（阿里云）

**Files:**
- Create: `src/lib/sms/aliyun.ts`

**Step 1: 创建 `src/lib/sms/aliyun.ts`**

```typescript
import Dysmsapi, * as $Dysmsapi from '@alicloud/dysmsapi20170525';
import * as $OpenApi from '@alicloud/openapi-client';
import { prisma } from '@/lib/db';

function createClient(): Dysmsapi {
  const config = new $OpenApi.Config({
    accessKeyId: process.env.ALIYUN_ACCESS_KEY_ID!,
    accessKeySecret: process.env.ALIYUN_ACCESS_KEY_SECRET!,
  });
  config.endpoint = 'dysmsapi.aliyuncs.com';
  return new Dysmsapi(config);
}

function generateOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export async function sendOtp(phone: string): Promise<{ ok: boolean; error?: string }> {
  // Rate-limit: max 1 OTP per minute per phone
  const recent = await prisma.otpCode.findFirst({
    where: {
      phone,
      createdAt: { gt: new Date(Date.now() - 60_000) },
    },
  });
  if (recent) return { ok: false, error: '请60秒后再试' };

  const code = generateOtp();
  const expiresAt = new Date(Date.now() + 5 * 60_000); // 5 min

  await prisma.otpCode.create({ data: { phone, code, expiresAt } });

  if (process.env.NODE_ENV === 'development') {
    // In dev, skip actual SMS and log to console
    console.log(`[SMS-DEV] OTP for ${phone}: ${code}`);
    return { ok: true };
  }

  try {
    const client = createClient();
    const req = new $Dysmsapi.SendSmsRequest({
      phoneNumbers: phone,
      signName: process.env.ALIYUN_SMS_SIGN_NAME!,
      templateCode: process.env.ALIYUN_SMS_TEMPLATE_CODE!,
      templateParam: JSON.stringify({ code }),
    });
    const res = await client.sendSms(req);
    if (res.body.code !== 'OK') {
      return { ok: false, error: res.body.message };
    }
    return { ok: true };
  } catch (e) {
    console.error('[sms] aliyun error:', e);
    return { ok: false, error: '短信发送失败' };
  }
}

export async function verifyOtp(phone: string, code: string): Promise<boolean> {
  const otp = await prisma.otpCode.findFirst({
    where: {
      phone,
      code,
      used: false,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  });
  if (!otp) return false;
  await prisma.otpCode.update({ where: { id: otp.id }, data: { used: true } });
  return true;
}
```

**Step 2: Commit**

```bash
git add src/lib/sms/
git commit -m "feat: add aliyun SMS OTP service"
```

---

## Task 4: Auth API Routes

**Files:**
- Create: `src/app/api/auth/register/route.ts`
- Create: `src/app/api/auth/login/route.ts`
- Create: `src/app/api/auth/send-otp/route.ts`
- Create: `src/app/api/auth/verify-otp/route.ts`
- Create: `src/app/api/auth/logout/route.ts`
- Create: `src/app/api/auth/me/route.ts`

**Step 1: `src/app/api/auth/register/route.ts` — 邮箱注册**

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { hashPassword, validatePassword } from '@/lib/auth/password';
import { signToken, setSessionCookie } from '@/lib/auth/jwt';

export async function POST(req: NextRequest) {
  const { email, password } = await req.json();

  if (!email || !password) {
    return NextResponse.json({ error: '邮箱和密码不能为空' }, { status: 400 });
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return NextResponse.json({ error: '邮箱格式不正确' }, { status: 400 });
  }
  const pwError = validatePassword(password);
  if (pwError) return NextResponse.json({ error: pwError }, { status: 400 });

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return NextResponse.json({ error: '该邮箱已注册' }, { status: 409 });

  const passwordHash = await hashPassword(password);
  const user = await prisma.user.create({ data: { email, passwordHash } });

  const token = await signToken({ userId: user.id, email: user.email ?? undefined });
  const cookieOptions = setSessionCookie(token);

  const res = NextResponse.json({ user: { id: user.id, email: user.email } });
  res.cookies.set(cookieOptions.name as string, cookieOptions.value as string, {
    httpOnly: cookieOptions.httpOnly as boolean,
    secure: cookieOptions.secure as boolean,
    sameSite: cookieOptions.sameSite as 'lax',
    maxAge: cookieOptions.maxAge as number,
    path: cookieOptions.path as string,
  });
  return res;
}
```

**Step 2: `src/app/api/auth/login/route.ts` — 邮箱登录**

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyPassword } from '@/lib/auth/password';
import { signToken, setSessionCookie } from '@/lib/auth/jwt';

export async function POST(req: NextRequest) {
  const { email, password } = await req.json();

  if (!email || !password) {
    return NextResponse.json({ error: '请输入邮箱和密码' }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.passwordHash) {
    return NextResponse.json({ error: '邮箱或密码错误' }, { status: 401 });
  }

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) return NextResponse.json({ error: '邮箱或密码错误' }, { status: 401 });

  const token = await signToken({ userId: user.id, email: user.email ?? undefined });
  const cookieOptions = setSessionCookie(token);

  const res = NextResponse.json({ user: { id: user.id, email: user.email } });
  res.cookies.set(cookieOptions.name as string, cookieOptions.value as string, {
    httpOnly: cookieOptions.httpOnly as boolean,
    secure: cookieOptions.secure as boolean,
    sameSite: cookieOptions.sameSite as 'lax',
    maxAge: cookieOptions.maxAge as number,
    path: cookieOptions.path as string,
  });
  return res;
}
```

**Step 3: `src/app/api/auth/send-otp/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { sendOtp } from '@/lib/sms/aliyun';

export async function POST(req: NextRequest) {
  const { phone } = await req.json();

  const phoneRegex = /^1[3-9]\d{9}$/;
  if (!phone || !phoneRegex.test(phone)) {
    return NextResponse.json({ error: '手机号格式不正确' }, { status: 400 });
  }

  const result = await sendOtp(phone);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 429 });
  }
  return NextResponse.json({ ok: true });
}
```

**Step 4: `src/app/api/auth/verify-otp/route.ts` — 手机号+OTP登录/注册**

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyOtp } from '@/lib/sms/aliyun';
import { signToken, setSessionCookie } from '@/lib/auth/jwt';

export async function POST(req: NextRequest) {
  const { phone, code } = await req.json();

  const phoneRegex = /^1[3-9]\d{9}$/;
  if (!phone || !phoneRegex.test(phone)) {
    return NextResponse.json({ error: '手机号格式不正确' }, { status: 400 });
  }
  if (!code || code.length !== 6) {
    return NextResponse.json({ error: '验证码格式不正确' }, { status: 400 });
  }

  const valid = await verifyOtp(phone, code);
  if (!valid) {
    return NextResponse.json({ error: '验证码错误或已过期' }, { status: 401 });
  }

  // Upsert user (auto-register on first login)
  const user = await prisma.user.upsert({
    where: { phone },
    update: {},
    create: { phone },
  });

  const token = await signToken({ userId: user.id, phone: user.phone ?? undefined });
  const cookieOptions = setSessionCookie(token);

  const res = NextResponse.json({ user: { id: user.id, phone: user.phone } });
  res.cookies.set(cookieOptions.name as string, cookieOptions.value as string, {
    httpOnly: cookieOptions.httpOnly as boolean,
    secure: cookieOptions.secure as boolean,
    sameSite: cookieOptions.sameSite as 'lax',
    maxAge: cookieOptions.maxAge as number,
    path: cookieOptions.path as string,
  });
  return res;
}
```

**Step 5: `src/app/api/auth/logout/route.ts`**

```typescript
import { NextResponse } from 'next/server';

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set('lifemap_session', '', { maxAge: 0, path: '/' });
  return res;
}
```

**Step 6: `src/app/api/auth/me/route.ts`**

```typescript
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
```

**Step 7: Commit**

```bash
git add src/app/api/auth/
git commit -m "feat: add auth API routes (register, login, OTP, logout, me)"
```

---

## Task 5: LifeMap CRUD API

**Files:**
- Create: `src/app/api/lifemap/route.ts` (GET list + POST save)
- Create: `src/app/api/lifemap/[id]/route.ts` (GET one + DELETE)

**Step 1: `src/app/api/lifemap/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/jwt';
import { prisma } from '@/lib/db';

// GET /api/lifemap — list user's life maps
export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const maps = await prisma.lifeMap.findMany({
    where: { userId: session.userId },
    select: {
      id: true, birthYear: true, birthCity: true, currentCity: true, locale: true,
      createdAt: true, updatedAt: true,
      _count: { select: { eraNodes: true, memories: true, branches: true } },
    },
    orderBy: { updatedAt: 'desc' },
  });
  return NextResponse.json({ maps });
}

// POST /api/lifemap — create or update life map (upsert by profile)
export async function POST(req: NextRequest) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { lifeMapId, profile, nodes, connections, memories, branches } = await req.json();

  // Upsert life map
  let lifeMap;
  if (lifeMapId) {
    // Verify ownership
    const existing = await prisma.lifeMap.findFirst({
      where: { id: lifeMapId, userId: session.userId },
    });
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    lifeMap = await prisma.lifeMap.update({
      where: { id: lifeMapId },
      data: {
        birthYear: profile.birthYear,
        birthCity: profile.birthCity,
        birthCityEn: profile.birthCityEn ?? profile.birthCity,
        currentCity: profile.currentCity,
        currentCityEn: profile.currentCityEn ?? profile.currentCity,
        locale: profile.locale ?? 'zh',
      },
    });
  } else {
    lifeMap = await prisma.lifeMap.create({
      data: {
        userId: session.userId,
        birthYear: profile.birthYear,
        birthCity: profile.birthCity,
        birthCityEn: profile.birthCityEn ?? profile.birthCity,
        currentCity: profile.currentCity,
        currentCityEn: profile.currentCityEn ?? profile.currentCity,
        locale: profile.locale ?? 'zh',
      },
    });
  }

  // Replace era nodes (delete + recreate for simplicity)
  if (nodes?.length) {
    await prisma.eraNode.deleteMany({ where: { lifeMapId: lifeMap.id } });
    await prisma.eraNode.createMany({
      data: nodes.map((n: Record<string, unknown>) => ({
        lifeMapId: lifeMap.id,
        externalId: n.id as string,
        title: n.title as string,
        titleEn: n.titleEn as string,
        description: n.description as string,
        descriptionEn: n.descriptionEn as string,
        year: n.year as number,
        userAge: n.userAge as number,
        city: n.city as string,
        cityEn: n.cityEn as string,
        lat: n.lat as number,
        lng: n.lng as number,
        category: n.category as string,
        importance: n.importance as number,
        emotionalTone: n.emotionalTone as string,
        isUserAdded: (n.isUserAdded as boolean) ?? false,
      })),
    });
  }

  // Replace connections
  if (connections?.length) {
    await prisma.connection.deleteMany({ where: { lifeMapId: lifeMap.id } });
    await prisma.connection.createMany({
      data: connections.map((c: Record<string, unknown>) => ({
        lifeMapId: lifeMap.id,
        externalId: c.id as string,
        fromNodeId: c.fromNodeId as string,
        toNodeId: c.toNodeId as string,
        type: c.type as string,
        strength: c.strength as number,
      })),
    });
  }

  // Upsert memories (incremental — don't delete existing)
  if (memories?.length) {
    for (const m of memories) {
      await prisma.memory.upsert({
        where: { id: m.dbId ?? 'nonexistent' },
        update: {},
        create: {
          lifeMapId: lifeMap.id,
          title: m.title,
          titleEn: m.titleEn,
          description: m.description,
          descriptionEn: m.descriptionEn,
          year: m.year,
          userAge: m.userAge,
          city: m.city,
          cityEn: m.cityEn,
          lat: m.lat,
          lng: m.lng,
          category: m.category,
          importance: m.importance,
          emotionalTone: m.emotionalTone,
          imageUrl: m.imageUrl,
        },
      });
    }
  }

  // Upsert branches
  if (branches?.length) {
    for (const b of branches) {
      const branch = await prisma.branch.upsert({
        where: { id: b.dbId ?? 'nonexistent' },
        update: { isVisible: b.isVisible },
        create: {
          lifeMapId: lifeMap.id,
          type: b.type,
          title: b.title,
          titleEn: b.titleEn,
          hypothesis: b.hypothesis ?? '',
          anchorYear: b.anchorYear ?? 2000,
          isVisible: b.isVisible ?? true,
        },
      });
      if (b.nodes?.length) {
        await prisma.branchNode.deleteMany({ where: { branchId: branch.id } });
        await prisma.branchNode.createMany({
          data: b.nodes.map((n: Record<string, unknown>) => ({
            branchId: branch.id,
            externalId: n.id as string,
            title: n.title as string,
            titleEn: n.titleEn as string,
            description: n.description as string,
            descriptionEn: n.descriptionEn as string,
            year: n.year as number,
            city: n.city as string,
            cityEn: n.cityEn as string,
            lat: n.lat as number,
            lng: n.lng as number,
            category: n.category as string,
            isGhost: (n.isGhost as boolean) ?? false,
          })),
        });
      }
    }
  }

  return NextResponse.json({ lifeMapId: lifeMap.id });
}
```

**Step 2: `src/app/api/lifemap/[id]/route.ts` — 读取单个地图**

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/jwt';
import { prisma } from '@/lib/db';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const lifeMap = await prisma.lifeMap.findFirst({
    where: { id, userId: session.userId },
    include: {
      eraNodes: { orderBy: { year: 'asc' } },
      connections: true,
      memories: { orderBy: { year: 'asc' } },
      branches: { include: { nodes: { orderBy: { year: 'asc' } } } },
    },
  });

  if (!lifeMap) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ lifeMap });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const existing = await prisma.lifeMap.findFirst({
    where: { id, userId: session.userId },
  });
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  await prisma.lifeMap.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
```

**Step 3: Commit**

```bash
git add src/app/api/lifemap/
git commit -m "feat: add lifemap CRUD API routes"
```

---

## Task 6: 前端用户状态 Store

**Files:**
- Create: `src/store/useUserStore.ts`

**Step 1: `src/store/useUserStore.ts`**

```typescript
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface UserInfo {
  id: string;
  email?: string;
  phone?: string;
}

interface UserStore {
  user: UserInfo | null;
  lifeMapId: string | null;
  isAuthModalOpen: boolean;
  authMode: 'login' | 'register';
  setUser: (user: UserInfo | null) => void;
  setLifeMapId: (id: string | null) => void;
  openAuthModal: (mode?: 'login' | 'register') => void;
  closeAuthModal: () => void;
  logout: () => void;
}

export const useUserStore = create<UserStore>()(
  persist(
    (set) => ({
      user: null,
      lifeMapId: null,
      isAuthModalOpen: false,
      authMode: 'login',
      setUser: (user) => set({ user }),
      setLifeMapId: (id) => set({ lifeMapId: id }),
      openAuthModal: (mode = 'login') => set({ isAuthModalOpen: true, authMode: mode }),
      closeAuthModal: () => set({ isAuthModalOpen: false }),
      logout: () => set({ user: null, lifeMapId: null }),
    }),
    {
      name: 'lifemap-user',
      partialize: (s) => ({ user: s.user, lifeMapId: s.lifeMapId }),
    }
  )
);
```

**Step 2: Commit**

```bash
git add src/store/useUserStore.ts
git commit -m "feat: add user store with persist"
```

---

## Task 7: 自动保存 Hook

**Files:**
- Create: `src/hooks/useAutoSave.ts`

**Step 1: `src/hooks/useAutoSave.ts`**

```typescript
import { useEffect, useRef, useCallback } from 'react';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useBranchStore } from '@/store/useBranchStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { useUserStore } from '@/store/useUserStore';

const DEBOUNCE_MS = 3000;

export function useAutoSave() {
  const { user, lifeMapId, setLifeMapId } = useUserStore();
  const { nodes, connections } = useLifeMapStore();
  const { branches } = useBranchStore();
  const { profile } = useOnboardingStore();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const save = useCallback(async () => {
    if (!user || !profile?.birthYear || nodes.length === 0) return;

    try {
      const res = await fetch('/api/lifemap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lifeMapId,
          profile,
          nodes,
          connections,
          branches,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.lifeMapId && data.lifeMapId !== lifeMapId) {
          setLifeMapId(data.lifeMapId);
        }
      }
    } catch (e) {
      console.error('[auto-save] failed:', e);
    }
  }, [user, lifeMapId, profile, nodes, connections, branches, setLifeMapId]);

  useEffect(() => {
    if (!user || nodes.length === 0) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(save, DEBOUNCE_MS);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [user, nodes, connections, branches, save]);
}
```

**Step 2: 在主页面 `/[locale]/page.tsx` 注册 hook**

在 `LifeMapPage` 组件顶部添加：

```typescript
import { useAutoSave } from '@/hooks/useAutoSave';

// 在组件内：
useAutoSave();
```

**Step 3: Commit**

```bash
git add src/hooks/useAutoSave.ts
git commit -m "feat: add debounced auto-save hook"
```

---

## Task 8: 登录/注册 UI 组件

**Files:**
- Create: `src/components/ui/AuthModal.tsx`

**Step 1: 创建 `src/components/ui/AuthModal.tsx`**

组件包含三个状态面板：
- `EmailPanel` — 邮箱注册/登录
- `PhonePanel` — 手机号+验证码
- Tab 切换 + 加载状态

完整代码参考 `OnboardingFlow.tsx` 的卡片样式（`GOLD = '#C9A84C'`，`CARD_BG = 'rgba(9,9,21,0.97)'`）。

关键交互：
1. **邮箱注册**：POST `/api/auth/register` → 成功后 `setUser()` + 关闭 Modal
2. **邮箱登录**：POST `/api/auth/login` → 同上
3. **手机OTP**：POST `/api/auth/send-otp` → 显示验证码输入 → POST `/api/auth/verify-otp`
4. 错误消息显示在表单内（红色小字）

> 实现时参考 `OnboardingFlow.tsx` 中的 `FieldGroup` / `FieldRow` 模式，保持视觉一致。

**Step 2: 在主页面挂载 AuthModal**

```typescript
// /[locale]/page.tsx 中
import AuthModal from '@/components/ui/AuthModal';
// ...
<AuthModal />
```

**Step 3: 在 BottomToolbar 添加用户头像/登录入口**

在工具栏右端添加：
- 未登录：「保存」按钮 → 触发 `openAuthModal('register')`
- 已登录：用户邮箱/手机前两位 + 退出按钮

**Step 4: Commit**

```bash
git add src/components/ui/AuthModal.tsx
git commit -m "feat: add auth modal (email + phone OTP)"
```

---

## Task 9: 加载已保存地图

**Files:**
- Create: `src/hooks/useRestoreMap.ts`

**Step 1: `src/hooks/useRestoreMap.ts`**

```typescript
import { useEffect } from 'react';
import { useUserStore } from '@/store/useUserStore';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';

export function useRestoreMap() {
  const { user, lifeMapId } = useUserStore();
  const { setNodes, addConnections } = useLifeMapStore();
  const { setProfile, setStep } = useOnboardingStore();

  useEffect(() => {
    if (!user || !lifeMapId) return;

    async function restore() {
      try {
        const res = await fetch(`/api/lifemap/${lifeMapId}`);
        if (!res.ok) return;
        const { lifeMap } = await res.json();

        // Restore profile
        setProfile({
          birthYear: lifeMap.birthYear,
          birthCity: lifeMap.birthCity,
          currentCity: lifeMap.currentCity,
        });

        // Restore nodes & connections
        const nodes = lifeMap.eraNodes.map((n: Record<string, unknown>) => ({
          id: n.externalId,
          ...n,
        }));
        setNodes(nodes);
        addConnections(lifeMap.connections.map((c: Record<string, unknown>) => ({
          id: c.externalId,
          ...c,
        })));

        setStep('complete');
      } catch (e) {
        console.error('[restore] failed:', e);
      }
    }

    restore();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, lifeMapId]);
}
```

**Step 2: 在主页面注册**

```typescript
import { useRestoreMap } from '@/hooks/useRestoreMap';
useRestoreMap();
```

**Step 3: Commit**

```bash
git add src/hooks/useRestoreMap.ts
git commit -m "feat: add map restore hook on login"
```

---

## Task 10: 类型检查 & 收尾

**Step 1: 运行类型检查**

```bash
npx tsc --noEmit
```

修复所有类型错误。

**Step 2: 运行 lint**

```bash
npm run lint
```

**Step 3: 清理 OTP 过期记录（可选 Cron）**

在 `src/app/api/cron/cleanup-otp/route.ts` 创建：

```typescript
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET() {
  const deleted = await prisma.otpCode.deleteMany({
    where: { expiresAt: { lt: new Date() } },
  });
  return NextResponse.json({ deleted: deleted.count });
}
```

在 `vercel.json` 或 cron 服务中每小时调用一次。

**Step 4: 最终 Commit**

```bash
git add -A
git commit -m "feat: complete CN data persistence - auth + lifemap save/restore"
```

---

## 后续：国际区（Supabase）方案

国际区方案作为独立 feature branch，主要差异：

| 模块 | 中文区 | 国际区 |
|------|--------|--------|
| Auth | 自建 JWT | `@supabase/ssr` + Supabase Auth |
| DB | Prisma + PostgreSQL | Supabase SDK（同结构表） |
| 短信 | 阿里云 | 不支持（或 Twilio） |
| Session | httpOnly Cookie | Supabase Session Cookie |
| 共享代码 | `src/lib/db.ts`, hooks | 替换为 `createClient()` |

可通过 `AUTH_PROVIDER=supabase` 环境变量切换，共用 `useUserStore` / `useAutoSave` / `useRestoreMap`，底层实现用 adapter 模式隔离。
