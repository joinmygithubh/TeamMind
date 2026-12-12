import { ArrowRight, Building2, Eye, EyeOff, Lock, Mail, ShieldCheck, User as UserIcon } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AuthLightShell } from "../../components/auth/AuthLightShell";
import { BrandLogo } from "../../components/common/BrandLogo";
import { api } from "../../services/api";
import { useAuthStore } from "../../store/useAuthStore";
import type { User } from "../../types";

const DEMO_ACCOUNTS = [
  { label: "Alice (ORG_OWNER · Acme & Beta)", email: "alice@acme.dev" },
  { label: "Bob (PROJECT_MANAGER · Acme)", email: "bob@acme.dev" },
  { label: "Carol (TEAM_MEMBER · Acme)", email: "carol@acme.dev" },
  { label: "Dave (VIEWER · Acme)", email: "dave@acme.dev" },
];

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const [email, setEmail] = useState("alice@acme.dev");
  const [password, setPassword] = useState("TeamMind123!");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.post<{ data: { user: User; accessToken: string } }>("/auth/login", {
        email,
        password,
      });
      setSession(res.data.data.user, res.data.data.accessToken);
      navigate("/app/dashboard", { replace: true });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message ?? "Login failed";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleDemo() {
    setError(null);
    try {
      const res = await api.post<{ data: { user: User; accessToken: string } }>("/auth/google", {
        email,
        name: email.split("@")[0],
      });
      setSession(res.data.data.user, res.data.data.accessToken);
      navigate("/app/dashboard", { replace: true });
    } catch {
      setError("Google OAuth sign-in requires valid Google credentials or configured email");
    }
  }

  return (
    <AuthLightShell
      headingPrefix="Welcome"
      headingAccent="Back!"
      subtitle="Sign in to your workspace and keep collaborating with your team."
    >
      <div className="text-center">
        <div className="mb-3 flex justify-center">
          <BrandLogo darkText size="sm" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-[#111827]">Welcome Back</h2>
        <p className="mt-1 text-xs text-[#64748B]">
          Welcome back! Please sign in to your account.
        </p>
      </div>

      <button
        type="button"
        onClick={handleGoogleDemo}
        className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-medium text-[#111827] shadow-2xs transition hover:border-indigo-300 hover:bg-[#F8FAFF]"
      >
        <GoogleIcon />
        Continue with Google
      </button>

      <div className="my-5 flex items-center gap-3 text-xs text-[#64748B]">
        <div className="h-px flex-1 bg-[#E2E8F0]" />
        <span>or</span>
        <div className="h-px flex-1 bg-[#E2E8F0]" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-[#111827]">
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#64748B]" />
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFF] py-2.5 pl-10 pr-3.5 text-sm text-[#111827] placeholder:text-[#64748B]/70 focus:border-[#6366F1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6366F1]/20"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="mb-1.5 block text-xs font-medium text-[#111827]"
          >
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#64748B]" />
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFF] py-2.5 pl-10 pr-10 text-sm text-[#111827] placeholder:text-[#64748B]/70 focus:border-[#6366F1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6366F1]/20"
            />
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-2.5 rounded p-0.5 text-[#64748B] hover:text-[#111827]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs">
          <label className="flex cursor-pointer items-center gap-2 text-[#64748B]">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-[#E2E8F0] accent-[#6366F1]"
            />
            <span>Remember me</span>
          </label>
          <Link to="/forgot-password" className="font-medium text-[#6366F1] hover:underline">
            Forgot password?
          </Link>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] px-5 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:opacity-95 active:scale-[0.99] disabled:opacity-60"
        >
          <span>{loading ? "Signing in..." : "Sign In"}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-[#64748B]">
        Don&apos;t have an account?{" "}
        <Link to="/register" className="font-semibold text-[#6366F1] hover:underline">
          Create Account
        </Link>
      </p>

      <div className="mt-6 border-t border-[#E2E8F0] pt-4">
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-[#64748B]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#6366F1]" />
          <span>Seeded Demo Accounts (password: TeamMind123!)</span>
        </div>
        <div className="grid gap-1.5">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              onClick={() => {
                setEmail(acc.email);
                setPassword("TeamMind123!");
              }}
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFF] px-3 py-1.5 text-left text-xs text-[#64748B] transition hover:border-indigo-300 hover:bg-[#EEF2FF] hover:text-[#111827]"
            >
              {acc.label}
            </button>
          ))}
        </div>
      </div>
    </AuthLightShell>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const [name, setName] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!acceptedTerms) {
      setError("Please accept the Terms of Service and Privacy Policy to continue.");
      return;
    }

    setLoading(true);
    try {
      const res = await api.post<{ data: { user: User; accessToken: string } }>("/auth/register", {
        name,
        email,
        password,
        ...(organizationName.trim() ? { organizationName: organizationName.trim() } : {}),
      });
      setSession(res.data.data.user, res.data.data.accessToken);
      navigate("/app/dashboard", { replace: true });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message ?? "Registration failed";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLightShell
      headingPrefix="Create Your"
      headingAccent="Workspace"
      subtitle="Bring your projects, documents, conversations, and AI assistant together in minutes."
    >
      <div className="text-center">
        <div className="mb-3 flex justify-center">
          <BrandLogo darkText size="sm" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-[#111827]">Create Your Workspace</h2>
        <p className="mt-1 text-xs text-[#64748B]">
          Start collaborating with your team for free.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
        <div>
          <label htmlFor="reg-name" className="mb-1 block text-xs font-medium text-[#111827]">
            Full Name
          </label>
          <div className="relative">
            <UserIcon className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#64748B]" />
            <input
              id="reg-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Samira Vance"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFF] py-2.5 pl-10 pr-3.5 text-sm text-[#111827] placeholder:text-[#64748B]/70 focus:border-[#6366F1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6366F1]/20"
            />
          </div>
        </div>

        <div>
          <label htmlFor="reg-org" className="mb-1 block text-xs font-medium text-[#111827]">
            Organization Name <span className="text-[#64748B]">(optional)</span>
          </label>
          <div className="relative">
            <Building2 className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#64748B]" />
            <input
              id="reg-org"
              value={organizationName}
              onChange={(e) => setOrganizationName(e.target.value)}
              placeholder="Vance Robotics"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFF] py-2.5 pl-10 pr-3.5 text-sm text-[#111827] placeholder:text-[#64748B]/70 focus:border-[#6366F1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6366F1]/20"
            />
          </div>
        </div>

        <div>
          <label htmlFor="reg-email" className="mb-1 block text-xs font-medium text-[#111827]">
            Work Email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#64748B]" />
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="samira@vancerobotics.com"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFF] py-2.5 pl-10 pr-3.5 text-sm text-[#111827] placeholder:text-[#64748B]/70 focus:border-[#6366F1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6366F1]/20"
            />
          </div>
        </div>

        <div>
          <label htmlFor="reg-password" className="mb-1 block text-xs font-medium text-[#111827]">
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#64748B]" />
            <input
              id="reg-password"
              type={showPassword ? "text" : "password"}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 8 characters"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFF] py-2.5 pl-10 pr-10 text-sm text-[#111827] placeholder:text-[#64748B]/70 focus:border-[#6366F1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6366F1]/20"
            />
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-2.5 rounded p-0.5 text-[#64748B] hover:text-[#111827]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="reg-confirm-password"
            className="mb-1 block text-xs font-medium text-[#111827]"
          >
            Confirm Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#64748B]" />
            <input
              id="reg-confirm-password"
              type={showPassword ? "text" : "password"}
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm your password"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFF] py-2.5 pl-10 pr-3.5 text-sm text-[#111827] placeholder:text-[#64748B]/70 focus:border-[#6366F1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6366F1]/20"
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-xs text-[#64748B]">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-[#E2E8F0] accent-[#6366F1]"
          />
          <span>
            I agree to the{" "}
            <Link to="/terms" className="font-medium text-[#6366F1] hover:underline">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link to="/privacy" className="font-medium text-[#6366F1] hover:underline">
              Privacy Policy
            </Link>
            .
          </span>
        </label>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] px-5 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:opacity-95 active:scale-[0.99] disabled:opacity-60"
        >
          <span>{loading ? "Creating Workspace..." : "Create Account"}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-[#64748B]">
        Already have an account?{" "}
        <Link to="/login" className="font-semibold text-[#6366F1] hover:underline">
          Log in
        </Link>
      </p>
    </AuthLightShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await api.post("/auth/forgot-password", { email });
    setSent(true);
  }

  return (
    <AuthLightShell
      headingPrefix="Reset Your"
      headingAccent="Password"
      subtitle="We will send a secure reset token to your workspace email address."
    >
      <div className="mb-4 flex justify-center">
        <BrandLogo darkText size="sm" />
      </div>
      <h2 className="text-center text-xl font-bold text-[#111827]">Forgot Password</h2>
      <p className="mt-1 text-center text-xs text-[#64748B]">
        Enter your email to receive password reset instructions.
      </p>

      {sent ? (
        <div className="mt-6 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800">
          <p>If an account exists for {email}, reset instructions have been dispatched.</p>
          <Link to="/reset-password" className="inline-block font-semibold text-[#6366F1] hover:underline">
            Enter Reset Token →
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#64748B]" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFF] py-2.5 pl-10 pr-3.5 text-sm text-[#111827] focus:border-[#6366F1] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/20"
          >
            Send Reset Instructions
          </button>
        </form>
      )}
      <p className="mt-5 text-center text-xs text-[#64748B]">
        <Link to="/login" className="font-semibold text-[#6366F1] hover:underline">
          ← Back to Sign In
        </Link>
      </p>
    </AuthLightShell>
  );
}

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post("/auth/reset-password", { token, password });
      navigate("/login");
    } catch {
      setError("Invalid or expired reset token");
    }
  }

  return (
    <AuthLightShell
      headingPrefix="Set a New"
      headingAccent="Password"
      subtitle="Enter your reset token and choose a strong password for your account."
    >
      <div className="mb-4 flex justify-center">
        <BrandLogo darkText size="sm" />
      </div>
      <h2 className="mb-5 text-center text-xl font-bold text-[#111827]">Choose New Password</h2>
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <input
          required
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="Reset token"
          className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFF] px-3.5 py-2.5 text-sm text-[#111827]"
        />
        <input
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="New password (min 8 chars)"
          className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFF] px-3.5 py-2.5 text-sm text-[#111827]"
        />
        {error && <p className="text-xs text-rose-600">{error}</p>}
        <button
          type="submit"
          className="w-full rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/20"
        >
          Update Password
        </button>
      </form>
    </AuthLightShell>
  );
}
