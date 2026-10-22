# 认证与授权架构

## 概览

系统提供两种独立的登录方式，共用同一套 JWT Session 机制：

| 方式 | 适用场景 | 限制 |
|---|---|---|
| 手机号 + 短信 OTP | 国内用户，无需记密码 | 仅支持大陆手机号（`1[3-9]\d{9}`），依赖阿里云短信 |
| 邮箱 + 密码 | 注册账号，出海用户 | 密码最低 8 位，需含字母和数字 |

两种方式成功后均生成同一格式的 JWT，存入 HttpOnly Cookie，有效期 30 天。

---

## 数据库模型

### User

```prisma
model User {
  id           String    @id @default(cuid())
  email        String?   @unique   // 邮箱登录用户
  phone        String?   @unique   // 手机登录用户
  passwordHash String?             // 邮箱登录时存储 bcrypt hash（手机登录无此字段）
  createdAt    DateTime  @default(now())
  lifeMaps     LifeMap[]
}
```

- `email` 和 `phone` 均为可选，但至少有一个不为 null
- 手机号用户的 `passwordHash` 为 null（OTP 验证通过即登录）
- 两种方式可绑定同一账号（未实现，目前各自独立）

### OtpCode

```prisma
model OtpCode {
  id        String   @id @default(cuid())
  phone     String
  code      String   // 6 位数字
  expiresAt DateTime               // 创建后 5 分钟过期
  used      Boolean  @default(false)
  attempts  Int      @default(false) // 累计错误次数，超 5 次作废
  createdAt DateTime @default(now())
}
```

---

## API 路由

### 手机号 OTP 流程

```
POST /api/auth/send-otp
  Body: { phone: "138xxxxxxxx" }
  → 频率限制：同一手机号 60 秒内只能发一次
  → 生成 6 位随机码，写入 OtpCode 表
  → 调用阿里云短信 API 发送
  → 开发模式（NEXT_PUBLIC_DEV_OTP=true）：响应体直接返回 devCode，不发短信

POST /api/auth/verify-otp
  Body: { phone: "138xxxxxxxx", code: "123456" }
  → 验证码有效期 5 分钟
  → 最多允许 5 次错误尝试，超出后该验证码作废
  → 原子性标记 used=true，防止并发重放
  → 验证通过：upsert User（首次登录自动注册），签发 JWT，设置 Cookie
```

### 邮箱密码流程

```
POST /api/auth/register
  Body: { email: "user@example.com", password: "abc12345" }
  → 密码规则：≥8 位，含字母，含数字
  → bcrypt hash（cost=12）存储
  → 邮箱已存在返回 409

POST /api/auth/login
  Body: { email: "user@example.com", password: "abc12345" }
  → bcryptjs.compare 验证
  → 成功签发 JWT，设置 Cookie
```

### 公共路由

```
GET  /api/auth/me
  → 读取 Cookie 中的 JWT，返回 { user: { id, email, phone, createdAt } }
  → 未登录返回 { user: null }

POST /api/auth/logout
  → 清除 Cookie（maxAge=0）
```

---

## JWT 与 Session

- **算法**：HS256
- **有效期**：30 天
- **存储**：HttpOnly Cookie（`lifemap_session`），Secure=true（生产环境），SameSite=Lax
- **Payload**：`{ userId, email?, phone?, iat, exp }`
- **密钥**：`JWT_SECRET` 环境变量（必填，≥32 字节随机串）

生成密钥：
```bash
openssl rand -base64 48
```

---

## 安全特性

| 特性 | 实现方式 |
|---|---|
| OTP 暴力破解防护 | 每个验证码最多 5 次错误尝试，超出自动作废 |
| OTP 重放防护 | 验证成功后原子性标记 `used=true`（updateMany count=1） |
| OTP 发送频率限制 | 同手机号 60 秒内只能请求一次 |
| 密码存储 | bcrypt cost=12（约 400ms/次，抵抗暴力破解） |
| Session 不可篡改 | HMAC-SHA256 签名，服务端验证 |
| Cookie 防 XSS | HttpOnly，JS 无法读取 |
| Cookie 防 CSRF | SameSite=Lax（阻止第三方 POST 携带 Cookie） |
| 错误信息模糊化 | 登录失败统一返回"邮箱或密码错误"，不区分是哪个错 |

---

## 中间件与路由保护

```ts
// middleware.ts — 保护需要登录的路由
```

前端另有 `NEXT_PUBLIC_FEATURE_AUTH_GATE=true` 环境变量，开启后在保存地图等操作前弹出 AuthModal 要求登录。

---

## 开发调试

在 `.env.local` 中设置：

```bash
NEXT_PUBLIC_DEV_OTP=true
```

效果：
- `send-otp` 不实际发送短信，在服务器日志打印验证码
- `verify-otp` 响应体中携带 `devCode` 字段，方便前端直接填入

**注意**：`NEXT_PUBLIC_DEV_OTP` 不依赖 `NODE_ENV`，需显式设置，防止 staging 环境意外泄露验证码。

---

## 已知限制与扩展建议

### 当前限制

1. **手机号仅支持大陆号码**
   - 正则 `/^1[3-9]\d{9}$/` 硬编码，国际号码直接拒绝
   - 出海场景需替换为邮箱 OTP（如 Resend API）

2. **无邮箱 OTP**
   - 目前邮箱方式需要设置密码，对国际用户有记忆负担
   - 建议增加邮箱验证码登录（6 位码发到邮箱）

3. **无第三方 OAuth**
   - 没有微信登录、Google 登录等
   - 国内推广时微信 OAuth 可大幅降低注册门槛

4. **无账号注销接口**
   - GDPR 要求提供数据删除权利
   - 出海前必须实现 `DELETE /api/auth/account`

5. **无刷新 Token 机制**
   - JWT 过期后直接失效，用户需重新登录
   - 30 天过期窗口较长，目前可接受

### 推荐扩展顺序

```
国内上线前：微信 OAuth（降低注册成本）
出海前：
  1. 邮箱 OTP（替代手机号 OTP）
  2. 账号注销接口（GDPR 合规）
  3. Google OAuth
```
