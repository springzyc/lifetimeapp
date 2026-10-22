"use client";

import { useState, useEffect, useCallback } from "react";
import { X, Mail, Phone, Lock, Hash } from "lucide-react";
import { useDialogFocus } from "@/hooks/useDialogFocus";
import { useUserStore } from "@/store/useUserStore";

// Design tokens
const CARD_BG = "rgba(9,9,21,0.97)";
const FIELD_BG = "rgba(255,255,255,0.04)";
const FIELD_BORDER = "rgba(255,255,255,0.07)";
const GOLD = "#C9A84C";
const GOLD_GLOW = "rgba(201,168,76,0.18)";
const TEXT_PRIMARY = "rgba(255,252,245,0.92)";
const TEXT_DIM = "rgba(255,252,245,0.38)";
const TEXT_HINT = "rgba(255,252,245,0.22)";

function FieldGroup({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        border: `1px solid ${FIELD_BORDER}`,
        borderRadius: "14px",
        overflow: "visible",
      }}
    >
      {children}
    </div>
  );
}

function FieldRow({
  icon,
  last = false,
  first = false,
  children,
}: {
  icon: React.ReactNode;
  last?: boolean;
  first?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className="flex items-center gap-3 px-4"
      style={{
        height: "46px",
        background: FIELD_BG,
        borderBottom: last ? "none" : `1px solid ${FIELD_BORDER}`,
        borderRadius: first
          ? "14px 14px 0 0"
          : last
            ? "0 0 14px 14px"
            : undefined,
      }}
    >
      <span style={{ color: TEXT_HINT, flexShrink: 0 }}>{icon}</span>
      {children}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  flex: 1,
  background: "transparent",
  border: "none",
  outline: "none",
  color: TEXT_PRIMARY,
  fontSize: "14px",
};

// ─── Email Panel ─────────────────────────────────────────────────────────────

interface EmailPanelProps {
  authMode: "login" | "register";
  onToggleMode: () => void;
  onSuccess: () => void;
}

function EmailPanel({ authMode, onToggleMode, onSuccess }: EmailPanelProps) {
  const { setUser } = useUserStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async () => {
    setError("");
    if (!email || !password) {
      setError("请填写邮箱和密码");
      return;
    }
    if (authMode === "register") {
      if (password.length < 8) {
        setError("密码至少8位，需包含字母和数字");
        return;
      }
      if (!/[A-Za-z]/.test(password)) {
        setError("密码需包含字母");
        return;
      }
      if (!/[0-9]/.test(password)) {
        setError("密码需包含数字");
        return;
      }
    }
    setLoading(true);
    try {
      const endpoint =
        authMode === "login" ? "/api/auth/login" : "/api/auth/register";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        // 409: email already registered → auto-switch to login
        if (res.status === 409) {
          setError("该邮箱已注册，请直接登录");
          onToggleMode();
        } else {
          setError(data?.error || "操作失败，请重试");
        }
        return;
      }
      setUser({ id: data.user.id, email: data.user.email });
      onSuccess();
    } catch {
      setError("网络错误，请重试");
    } finally {
      setLoading(false);
    }
  };

  const handleToggleMode = () => {
    setError("");
    onToggleMode();
  };

  return (
    <div className="flex flex-col gap-4">
      <FieldGroup>
        <FieldRow icon={<Mail size={15} />} first>
          <input
            type="email"
            placeholder="邮箱地址"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={{ ...inputStyle }}
            autoComplete="email"
          />
        </FieldRow>
        <FieldRow icon={<Lock size={15} />} last>
          <input
            type="password"
            placeholder="密码（至少8位，含字母和数字）"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{ ...inputStyle }}
            autoComplete={
              authMode === "login" ? "current-password" : "new-password"
            }
            onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
          />
        </FieldRow>
      </FieldGroup>

      {error && (
        <p style={{ color: "#F87171", fontSize: "13px", margin: 0 }}>{error}</p>
      )}

      <button
        onClick={handleToggleMode}
        style={{
          background: "none",
          border: "none",
          color: GOLD,
          fontSize: "13px",
          cursor: "pointer",
          padding: 0,
          textAlign: "left",
        }}
      >
        {authMode === "login" ? "没有账号？注册" : "已有账号？登录"}
      </button>

      <button
        onClick={handleSubmit}
        disabled={loading}
        style={{
          height: "48px",
          borderRadius: "12px",
          background: loading ? GOLD_GLOW : GOLD,
          color: loading ? GOLD : "#1a1408",
          fontWeight: 600,
          fontSize: "15px",
          border: "none",
          cursor: loading ? "not-allowed" : "pointer",
          transition: "background 0.2s",
          width: "100%",
        }}
      >
        {loading ? "..." : authMode === "login" ? "登录" : "注册"}
      </button>
    </div>
  );
}

// ─── Phone Panel ─────────────────────────────────────────────────────────────

interface PhonePanelProps {
  onSuccess: () => void;
}

function PhonePanel({ onSuccess }: PhonePanelProps) {
  const { setUser } = useUserStore();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [loadingSend, setLoadingSend] = useState(false);
  const [loadingVerify, setLoadingVerify] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const handleSendOtp = async () => {
    setError("");
    if (!phone || !/^1[3-9]\d{9}$/.test(phone)) {
      setError("请输入有效的手机号（1开头，11位）");
      return;
    }
    setLoadingSend(true);
    try {
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "发送失败，请重试");
        return;
      }
      setOtpSent(true);
      setCountdown(60);
      // Dev mode: auto-fill OTP for testing
      if (data.devCode) setCode(data.devCode);
    } catch {
      setError("网络错误，请重试");
    } finally {
      setLoadingSend(false);
    }
  };

  const handleVerify = async () => {
    setError("");
    if (!code || code.length !== 6) {
      setError("请输入6位验证码");
      return;
    }
    setLoadingVerify(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "验证失败，请重试");
        return;
      }
      setUser({ id: data.user.id, phone: data.user.phone });
      onSuccess();
    } catch {
      setError("网络错误，请重试");
    } finally {
      setLoadingVerify(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <FieldGroup>
        <FieldRow icon={<Phone size={15} />} first last={!otpSent}>
          <input
            type="tel"
            placeholder="手机号（11位）"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            style={{ ...inputStyle }}
            maxLength={11}
          />
          <button
            onClick={handleSendOtp}
            disabled={loadingSend || countdown > 0}
            style={{
              flexShrink: 0,
              background: GOLD_GLOW,
              border: `1px solid rgba(201,168,76,0.3)`,
              color: countdown > 0 ? TEXT_DIM : GOLD,
              borderRadius: "8px",
              padding: "4px 10px",
              fontSize: "12px",
              cursor: loadingSend || countdown > 0 ? "not-allowed" : "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {loadingSend
              ? "..."
              : countdown > 0
                ? `${countdown}s 后重试`
                : "发送验证码"}
          </button>
        </FieldRow>
        {otpSent && (
          <FieldRow icon={<Hash size={15} />} last>
            <input
              type="text"
              placeholder="6位验证码"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              style={{ ...inputStyle }}
              maxLength={6}
              onKeyDown={(e) => e.key === "Enter" && handleVerify()}
            />
          </FieldRow>
        )}
      </FieldGroup>

      {error && (
        <p style={{ color: "#F87171", fontSize: "13px", margin: 0 }}>{error}</p>
      )}

      {otpSent && (
        <button
          onClick={handleVerify}
          disabled={loadingVerify}
          style={{
            height: "48px",
            borderRadius: "12px",
            background: loadingVerify ? GOLD_GLOW : GOLD,
            color: loadingVerify ? GOLD : "#1a1408",
            fontWeight: 600,
            fontSize: "15px",
            border: "none",
            cursor: loadingVerify ? "not-allowed" : "pointer",
            transition: "background 0.2s",
            width: "100%",
          }}
        >
          {loadingVerify ? "..." : "验证登录"}
        </button>
      )}
    </div>
  );
}

// ─── AuthModal ────────────────────────────────────────────────────────────────

export default function AuthModal() {
  const { isAuthModalOpen, authMode, closeAuthModal, openAuthModal } =
    useUserStore();
  const [tab, setTab] = useState<"email" | "phone">("email");

  const handleClose = useCallback(() => closeAuthModal(), [closeAuthModal]);
  const modalRef = useDialogFocus(isAuthModalOpen, handleClose);

  const handleSuccess = useCallback(() => {
    closeAuthModal();
  }, [closeAuthModal]);

  const toggleMode = useCallback(() => {
    openAuthModal(authMode === "login" ? "register" : "login");
  }, [authMode, openAuthModal]);

  useEffect(() => {
    if (!isAuthModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isAuthModalOpen, handleClose]);

  if (!isAuthModalOpen) return null;

  return (
    <div
      ref={modalRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="登录并同步地图"
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: "rgba(3,3,12,0.82)", backdropFilter: "blur(4px)" }}
      onClick={handleClose}
    >
      {/* Card */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in"
        style={{
          background: CARD_BG,
          border: `1px solid ${FIELD_BORDER}`,
          borderRadius: "20px",
          boxShadow:
            "0 40px 100px rgba(0,0,0,0.8), 0 0 0 1px rgba(255,255,255,0.04) inset, 0 0 60px rgba(201,168,76,0.06)",
          width: "100%",
          maxWidth: "400px",
          padding: "32px",
          position: "relative",
          overflow: "visible",
          margin: "0 16px",
        }}
      >
        {/* Gold hairline top accent */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: "1px",
            background:
              "linear-gradient(90deg, transparent 0%, #C9A84C 50%, transparent 100%)",
          }}
        />

        {/* Close button */}
        <button
          onClick={handleClose}
          aria-label="关闭登录 / Close sign in"
          style={{
            position: "absolute",
            top: "16px",
            right: "16px",
            background: "rgba(255,255,255,0.06)",
            border: `1px solid ${FIELD_BORDER}`,
            borderRadius: "8px",
            color: TEXT_DIM,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "30px",
            height: "30px",
          }}
        >
          <X size={14} />
        </button>

        {/* Title */}
        <div style={{ marginBottom: "24px" }}>
          <h2
            style={{
              color: TEXT_PRIMARY,
              fontSize: "20px",
              fontWeight: 700,
              letterSpacing: "-0.025em",
              margin: 0,
              marginBottom: "6px",
              lineHeight: 1.2,
            }}
          >
            保存你的星迹
          </h2>
          <p
            style={{
              color: TEXT_DIM,
              fontSize: "12px",
              margin: 0,
              lineHeight: 1.55,
            }}
          >
            登录后可同步到云端，并支持导出备份
          </p>
        </div>

        {/* Tab switcher */}
        <div
          className="flex gap-1 mb-5"
          style={{
            background: FIELD_BG,
            border: `1px solid ${FIELD_BORDER}`,
            borderRadius: "10px",
            padding: "3px",
          }}
        >
          {(["email", "phone"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              style={{
                flex: 1,
                height: "34px",
                borderRadius: "8px",
                background: tab === t ? GOLD_GLOW : "transparent",
                border:
                  tab === t
                    ? `1px solid rgba(201,168,76,0.3)`
                    : "1px solid transparent",
                color: tab === t ? GOLD : TEXT_DIM,
                fontWeight: tab === t ? 600 : 400,
                fontSize: "13px",
                cursor: "pointer",
                transition: "all 0.15s",
              }}
            >
              {t === "email" ? "邮箱登录" : "手机登录"}
            </button>
          ))}
        </div>

        {/* Panels */}
        {tab === "email" ? (
          <EmailPanel
            authMode={authMode}
            onToggleMode={toggleMode}
            onSuccess={handleSuccess}
          />
        ) : (
          <PhonePanel onSuccess={handleSuccess} />
        )}
      </div>
    </div>
  );
}
