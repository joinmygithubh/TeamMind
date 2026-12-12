import { motion } from "framer-motion";
import {
  BarChart3,
  CheckCircle2,
  Folder,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { BrandLogo } from "../common/BrandLogo";

interface AuthLightShellProps {
  headingPrefix: string;
  headingAccent: string;
  subtitle: string;
  children: ReactNode;
}

const HIGHLIGHTS = [
  {
    icon: Zap,
    label: "Access your projects & tasks",
    tone: "bg-[#EEF2FF] text-[#6366F1]",
  },
  {
    icon: Users,
    label: "Collaborate with your team",
    tone: "bg-[#DBEAFE] text-[#4F46E5]",
  },
  {
    icon: Sparkles,
    label: "Get AI-powered productivity",
    tone: "bg-violet-100 text-[#8B5CF6]",
  },
];

export function AuthLightShell({
  headingPrefix,
  headingAccent,
  subtitle,
  children,
}: AuthLightShellProps) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#F8FAFF] text-[#111827]">
      {/* Abstract Pastel Lavender & Blue Technology Background */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* Soft pastel gradient blobs */}
        <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-[#EEF2FF] opacity-90 blur-3xl" />
        <div className="absolute right-0 top-1/4 h-[28rem] w-[28rem] rounded-full bg-[#DBEAFE] opacity-75 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-violet-100/70 blur-3xl" />

        {/* Flowing SVG waves */}
        <svg
          className="absolute inset-0 h-full w-full opacity-75"
          viewBox="0 0 1440 900"
          preserveAspectRatio="none"
          fill="none"
        >
          <path
            d="M-80 620C220 500 440 730 760 610C1080 490 1240 240 1520 300V920H-80V620Z"
            fill="url(#authWaveA)"
          />
          <path
            d="M-60 200C260 80 490 290 820 180C1150 70 1300 -20 1520 60V0H-60V200Z"
            fill="url(#authWaveB)"
          />
          <defs>
            <linearGradient id="authWaveA" x1="0" y1="320" x2="1440" y2="900" gradientUnits="userSpaceOnUse">
              <stop stopColor="#EEF2FF" stopOpacity="0.9" />
              <stop offset="0.55" stopColor="#DBEAFE" stopOpacity="0.65" />
              <stop offset="1" stopColor="#EEF2FF" stopOpacity="0.85" />
            </linearGradient>
            <linearGradient id="authWaveB" x1="0" y1="0" x2="1440" y2="260" gradientUnits="userSpaceOnUse">
              <stop stopColor="#DBEAFE" stopOpacity="0.55" />
              <stop offset="1" stopColor="#EEF2FF" stopOpacity="0.35" />
            </linearGradient>
          </defs>
        </svg>

        {/* Subtle dot matrix */}
        <div
          className="absolute left-8 top-10 hidden h-24 w-24 opacity-40 sm:block"
          style={{
            backgroundImage: "radial-gradient(#6366F1 1.5px, transparent 1.5px)",
            backgroundSize: "14px 14px",
          }}
        />
      </div>

      {/* Main Content Container */}
      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col justify-center px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Welcome + Illustration */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6"
          >
            <div className="mb-6 flex items-center justify-between">
              <Link to="/" aria-label="TeamMind Home" className="inline-flex">
                <BrandLogo darkText />
              </Link>
              <Link
                to="/"
                className="text-xs font-medium text-[#64748B] transition hover:text-[#6366F1] lg:hidden"
              >
                ← Back home
              </Link>
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-[#111827] sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
              {headingPrefix}{" "}
              <span className="bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] bg-clip-text text-transparent">
                {headingAccent}
              </span>
            </h1>

            <p className="mt-3 max-w-md text-sm leading-relaxed text-[#64748B] sm:text-base">
              {subtitle}
            </p>

            {/* 3 Feature Highlights */}
            <ul className="mt-6 space-y-3">
              {HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.label} className="flex items-center gap-3 text-sm font-medium text-[#111827]">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${item.tone}`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span>{item.label}</span>
                  </li>
                );
              })}
            </ul>

            {/* Compact Workspace Illustration on Mobile, Rich Layered Illustration on Desktop */}
            <div className="relative mt-8 hidden sm:block">
              {/* Floating geometric icon badges */}
              <motion.div
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                className="absolute -top-4 right-14 z-10 flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#6366F1] shadow-lg shadow-indigo-500/15"
              >
                <BarChart3 className="h-5 w-5" />
              </motion.div>
              <motion.div
                animate={{ y: [0, 6, 0] }}
                transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
                className="absolute right-2 top-14 z-10 flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#8B5CF6] shadow-lg shadow-violet-500/15"
              >
                <Folder className="h-5 w-5" />
              </motion.div>

              <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white/95 shadow-xl shadow-indigo-500/10">
                <div className="grid grid-cols-12">
                  {/* Mini indigo sidebar */}
                  <div className="col-span-3 bg-gradient-to-b from-[#4F46E5] to-[#6366F1] p-3 text-white">
                    <div className="mb-3 text-[10px] font-semibold tracking-wide text-indigo-100">
                      TeamMind
                    </div>
                    <div className="space-y-1.5 text-[9px] text-indigo-100/90">
                      <div className="rounded-md bg-white/20 px-2 py-1 font-semibold text-white">
                        Dashboard
                      </div>
                      <div className="px-2 py-0.5">My Tasks</div>
                      <div className="px-2 py-0.5">Projects</div>
                      <div className="px-2 py-0.5">Documents</div>
                      <div className="px-2 py-0.5">AI Assistant</div>
                    </div>
                  </div>

                  {/* Mini light workspace content */}
                  <div className="col-span-9 bg-[#F8FAFC] p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-[#111827]">Good morning, Team!</p>
                        <p className="text-[10px] text-[#64748B]">Let&apos;s achieve more together.</p>
                      </div>
                      <span className="rounded-full bg-[#EEF2FF] px-2 py-0.5 text-[9px] font-semibold text-[#6366F1]">
                        Workspace Preview
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { label: "Projects", val: "12" },
                        { label: "Tasks", val: "48" },
                        { label: "Docs", val: "24" },
                        { label: "On Track", val: "98%" },
                      ].map((stat) => (
                        <div
                          key={stat.label}
                          className="rounded-xl border border-[#E2E8F0] bg-white p-2 text-center"
                        >
                          <p className="text-xs font-bold text-[#111827]">{stat.val}</p>
                          <p className="text-[9px] text-[#64748B]">{stat.label}</p>
                        </div>
                      ))}
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2.5">
                      <div className="flex items-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-white p-2.5">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-4 border-[#6366F1] border-r-[#DBEAFE] text-[10px] font-bold text-[#111827]">
                          78%
                        </div>
                        <div className="text-[9px] text-[#64748B]">
                          <p className="font-semibold text-[#111827]">Project Progress</p>
                          <p>On Track · Low Risk</p>
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#E2E8F0] bg-white p-2.5 text-[9px]">
                        <p className="font-semibold text-[#111827]">Recent Activity</p>
                        <p className="mt-1 flex items-center gap-1 text-[#64748B]">
                          <CheckCircle2 className="h-3 w-3 text-[#10B981]" />
                          New task assigned
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 text-[#64748B]">
                          <Sparkles className="h-3 w-3 text-[#8B5CF6]" />
                          Document indexed
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Compact illustration badge on small mobile screens */}
            <div className="mt-5 flex items-center justify-between rounded-2xl border border-[#E2E8F0] bg-white/90 px-4 py-3 shadow-xs sm:hidden">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#6366F1]">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div className="text-xs">
                  <p className="font-semibold text-[#111827]">Projects, Docs &amp; AI RAG</p>
                  <p className="text-[11px] text-[#64748B]">All in one connected workspace</p>
                </div>
              </div>
              <span className="rounded-full bg-[#DBEAFE] px-2.5 py-0.5 text-[10px] font-semibold text-[#4F46E5]">
                78% Ready
              </span>
            </div>
          </motion.div>

          {/* Right Column: White Authentication Card */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08 }}
            className="lg:col-span-6"
          >
            <div className="mx-auto w-full max-w-md rounded-3xl border border-[#E2E8F0] bg-white p-7 shadow-xl shadow-indigo-500/10 sm:p-9">
              {children}
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
