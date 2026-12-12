import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Bot,
  Building2,
  Check,
  ChevronDown,
  FileSearch,
  FolderKanban,
  Layers,
  Lock,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Card } from "../../components/common/UiPrimitives";
import { Button } from "../../components/common/Button";
import { HeroDashboardPreview } from "../../components/public/HeroDashboardPreview";
import { PublicFooter } from "../../components/public/PublicFooter";
import { PublicNavbar } from "../../components/public/PublicNavbar";
import { API_BASE_URL } from "../../services/api";

interface PublicPlan {
  tier: "FREE" | "PRO" | "BUSINESS";
  name: string;
  tagline: string;
  recommended?: boolean;
  priceMonthlyUsd: number | null;
  priceYearlyUsd: number | null;
  priceLabel: string;
  features: string[];
}

const FALLBACK_PLANS: PublicPlan[] = [
  {
    tier: "FREE",
    name: "Free",
    tagline: "For small teams exploring an intelligent workspace.",
    priceMonthlyUsd: 0,
    priceYearlyUsd: 0,
    priceLabel: "Free",
    features: ["Basic workspace", "Limited projects", "Limited documents", "Basic AI usage"],
  },
  {
    tier: "PRO",
    name: "Pro",
    tagline: "For growing teams collaborating across projects and AI knowledge.",
    recommended: true,
    priceMonthlyUsd: null,
    priceYearlyUsd: null,
    priceLabel: "Configurable",
    features: [
      "More projects",
      "More document storage",
      "Advanced AI assistant",
      "Advanced productivity features",
    ],
  },
  {
    tier: "BUSINESS",
    name: "Business",
    tagline: "For multi-team organizations needing scale and governance.",
    priceMonthlyUsd: null,
    priceYearlyUsd: null,
    priceLabel: "Configurable",
    features: [
      "Multiple teams",
      "Advanced permissions",
      "Higher AI usage",
      "Team analytics & organization controls",
    ],
  },
];

const FAQS = [
  {
    q: "What is this workspace platform?",
    a: "TeamMind is a multi-tenant collaborative workspace combining project management, Kanban tasks, document storage, live team discussions, and an organization-scoped AI assistant in one unified application.",
  },
  {
    q: "How does the AI assistant work?",
    a: "Uploaded documents are extracted, split into overlapping chunks, embedded into vectors, and indexed in MongoDB Atlas Vector Search. When you ask a question, the assistant retrieves only chunks your organization and role can access and streams grounded answers with source citations.",
  },
  {
    q: "Can I invite my entire team?",
    a: "Yes. Organization owners and admins can invite teammates by email and assign granular roles including Organization Admin, Project Manager, Team Member, or Viewer.",
  },
  {
    q: "Are my documents secure?",
    a: "Yes. Every resource is strictly isolated by organizationId, document-level access permissions are enforced on both REST queries and vector retrieval, and retrieved text is treated as untrusted input with prompt-injection safeguards.",
  },
  {
    q: "Can I manage multiple projects?",
    a: "Yes. You can run multiple projects per organization with List, Kanban drag-and-drop, Calendar, and Overview views, plus switch across multiple organizations from the sidebar.",
  },
  {
    q: "What is included in the free plan?",
    a: "The Free plan includes 1 organization workspace, core project and task tracking, document uploads with semantic search, and starter monthly AI assistant usage.",
  },
  {
    q: "Can I upgrade my subscription later?",
    a: "Yes. Organization owners can upgrade, switch tiers, or cancel subscriptions anytime directly from the workspace Billing page.",
  },
];

export function HomePage() {
  const [yearly, setYearly] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const plansQuery = useQuery({
    queryKey: ["public-plans"],
    queryFn: async () => {
      const res = await axios.get<{ data: { plans: PublicPlan[] } }>(
        `${API_BASE_URL}/subscriptions/plans`
      );
      return res.data.data.plans;
    },
    retry: false,
  });

  const plans = plansQuery.data ?? FALLBACK_PLANS;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#111827]">
      <PublicNavbar />

      <section className="relative overflow-hidden border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-12 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6"
          >
            <Badge tone="indigo" className="mb-5">
              <Sparkles className="h-3 w-3 text-[#7C3AED]" />
              AI-Powered Multi-Tenant Team Workspace
            </Badge>

            <h1 className="text-4xl font-bold tracking-tight text-[#111827] sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
              Your Entire Team.
              <span className="block text-[#6366F1]">One Intelligent Workspace.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Bring projects, documents, conversations, and AI-powered productivity together in one
              seamless workspace. Work smarter, collaborate better, and achieve more.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link to="/register">
                <Button variant="primary" size="lg">
                  Get Started Free
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="#features">
                <Button variant="secondary" size="lg">
                  Explore Features
                </Button>
              </a>
            </div>

            <p className="mt-5 flex items-center gap-2 text-xs font-medium text-slate-500">
              <ShieldCheck className="h-4 w-4 text-[#10B981]" />
              Everything your team needs to move forward.
            </p>
          </motion.div>

          <div className="lg:col-span-6">
            <HeroDashboardPreview />
          </div>
        </div>
      </section>

      <section className="border-b border-[#E2E8F0] bg-[#F8FAFC] py-12">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          {[
            {
              icon: Layers,
              title: "One Connected Workspace",
              desc: "Keep projects, tasks, files, and threads unified instead of split across disconnected tools.",
            },
            {
              icon: Sparkles,
              title: "AI-Powered Productivity",
              desc: "Query your knowledge base, summarize discussions, and draft tasks with human confirmation.",
            },
            {
              icon: MessageSquare,
              title: "Seamless Team Collaboration",
              desc: "Stay aligned with real-time Kanban updates, mentions, notifications, and live channels.",
            },
            {
              icon: Lock,
              title: "Secure Organization Management",
              desc: "Strict tenant isolation, role-based access control, and organization-scoped permissions.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-3.5 rounded-2xl border border-[#E2E8F0] bg-white p-5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#6366F1]">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[#111827]">{item.title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section id="features" className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge tone="indigo">Platform Capabilities</Badge>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#111827] sm:text-4xl">
              Built for high-velocity teams
            </h2>
            <p className="mt-3 text-sm text-slate-600 sm:text-base">
              Every module is designed to keep context connected and permissions verified at every layer.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: FolderKanban,
                title: "Smart Project Management",
                points: ["Organize projects", "Assign responsibilities", "Track progress", "Manage deadlines"],
                tag: "Structure",
              },
              {
                icon: Zap,
                title: "Intelligent Task Management",
                points: ["Kanban boards", "Task assignments", "Priority management", "Real-time updates"],
                tag: "Execution",
              },
              {
                icon: Bot,
                title: "AI Workspace Assistant",
                points: [
                  "Ask questions about documents",
                  "Summarize discussions",
                  "Generate tasks",
                  "Find information instantly",
                ],
                tag: "AI RAG",
                ai: true,
              },
              {
                icon: FileSearch,
                title: "Centralized Document Management",
                points: [
                  "Secure uploads",
                  "Document organization",
                  "Semantic search",
                  "AI document understanding",
                ],
                tag: "Knowledge",
              },
              {
                icon: MessageSquare,
                title: "Real-Time Collaboration",
                points: ["Live discussions", "Comments", "Notifications", "Team activity"],
                tag: "Live Sync",
              },
              {
                icon: Building2,
                title: "Team & Organization Management",
                points: [
                  "Multiple organizations",
                  "Team invitations",
                  "Role-based permissions",
                  "Organization-level security",
                ],
                tag: "Governance",
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <Card key={feat.title} hover className="p-6">
                  <div className="flex items-center justify-between">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                        feat.ai
                          ? "bg-violet-50 text-[#7C3AED]"
                          : "bg-[#EEF2FF] text-[#6366F1]"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <Badge tone={feat.ai ? "violet" : "neutral"}>{feat.tag}</Badge>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-[#111827]">{feat.title}</h3>
                  <ul className="mt-3 space-y-2 text-xs text-slate-600">
                    {feat.points.map((pt) => (
                      <li key={pt} className="flex items-center gap-2">
                        <Check className="h-3.5 w-3.5 text-[#10B981]" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      <section className="border-y border-[#E2E8F0] bg-white py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-5">
            <Badge tone="violet">
              <Sparkles className="h-3 w-3" /> Context-Aware Workspace AI
            </Badge>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-[#111827] sm:text-4xl">
              Meet Your Team&apos;s Intelligent Assistant.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
              Ask questions, uncover insights, summarize documents, and turn ideas into actionable
              tasks — all using your workspace knowledge.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-slate-700">
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-[#7C3AED]" />
                Grounded answers with inline document citations
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-[#7C3AED]" />
                Tenant-isolated vector search with document access control
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-[#7C3AED]" />
                Structured task suggestions you review before saving
              </li>
            </ul>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#0B1020] p-5 text-slate-100 shadow-xl">
              <div className="mb-4 flex items-center justify-between border-b border-[#263247] pb-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#7C3AED] text-white">
                    <Bot className="h-4 w-4" />
                  </span>
                  <span className="text-sm font-semibold">TeamMind AI Assistant</span>
                </div>
                <span className="rounded-full bg-violet-500/20 px-2.5 py-0.5 text-[10px] font-medium text-violet-300">
                  Illustrative Preview
                </span>
              </div>

              <div className="space-y-4 text-xs">
                <div className="ml-auto max-w-md rounded-2xl rounded-br-sm bg-[#6366F1] px-4 py-3 text-white">
                  &ldquo;Summarize our latest project discussions and identify pending tasks.&rdquo;
                </div>

                <div className="rounded-2xl rounded-bl-sm border border-[#263247] bg-[#111827] p-4">
                  <p className="font-semibold text-white">Here is your project summary:</p>
                  <ul className="mt-2.5 space-y-1.5 text-slate-300">
                    <li>• 3 important decisions identified.</li>
                    <li>• 5 pending action items.</li>
                    <li>• 2 upcoming deadlines.</li>
                    <li>• 1 task requiring immediate attention.</li>
                  </ul>

                  <div className="mt-3 flex flex-wrap gap-2 border-t border-[#263247] pt-3">
                    <span className="rounded-md border border-[#263247] bg-[#0B1020] px-2.5 py-1 text-[10px] text-cyan-300">
                      [1] #engineering-thread
                    </span>
                    <span className="rounded-md border border-[#263247] bg-[#0B1020] px-2.5 py-1 text-[10px] text-cyan-300">
                      [2] Q4_Release_Spec.pdf
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-violet-500/40 bg-violet-950/30 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-violet-200">
                      Suggested Task Preview (Requires Confirmation)
                    </span>
                    <span className="rounded bg-[#10B981]/20 px-2 py-0.5 text-[10px] font-medium text-[#10B981]">
                      Confirm &amp; Create
                    </span>
                  </div>
                  <p className="mt-1.5 text-slate-300">
                    &ldquo;Complete security audit checklist ahead of Friday API freeze&rdquo; · Priority:
                    HIGH
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge tone="indigo">Workflow</Badge>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#111827]">How It Works</h2>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: "01",
                title: "Create Your Workspace",
                desc: "Launch a dedicated organization with clean tenant isolation in seconds.",
              },
              {
                step: "02",
                title: "Invite Your Team",
                desc: "Add teammates and assign clear role-based permissions across teams.",
              },
              {
                step: "03",
                title: "Manage Projects & Documents",
                desc: "Organize projects, track Kanban tasks, and upload searchable documents.",
              },
              {
                step: "04",
                title: "Let AI Help You Work Smarter",
                desc: "Ask questions, summarize threads, and turn workspace context into tasks.",
              },
            ].map((item) => (
              <Card key={item.step} className="p-6">
                <span className="text-xs font-bold tracking-wider text-[#6366F1]">
                  STEP {item.step}
                </span>
                <h3 className="mt-3 text-base font-semibold text-[#111827]">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section id="benefits" className="border-y border-[#E2E8F0] bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge tone="emerald">Outcomes</Badge>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#111827]">
              Why teams switch to TeamMind
            </h2>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                title: "Reduce scattered information",
                desc: "Bring specs, decisions, discussions, and tasks into one searchable source of truth.",
              },
              {
                title: "Save time searching documents",
                desc: "Semantic vector search surfaces exact answers and source citations in seconds.",
              },
              {
                title: "Improve collaboration",
                desc: "Real-time task boards, discussions, and notifications keep everyone aligned.",
              },
              {
                title: "Track project progress",
                desc: "Monitor completion velocity, overdue items, and upcoming deadlines at a glance.",
              },
              {
                title: "Automate repetitive work",
                desc: "Summarize long threads and generate structured task drafts from meeting notes.",
              },
              {
                title: "Make better-informed decisions",
                desc: "Turn workspace activity and document knowledge into clear executive insights.",
              },
            ].map((b) => (
              <div
                key={b.title}
                className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5"
              >
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#6366F1]" />
                  <h3 className="text-sm font-semibold text-[#111827]">{b.title}</h3>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{b.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="pricing" className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge tone="indigo">Plans &amp; Packaging</Badge>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#111827]">
              Flexible plans for every stage
            </h2>
            <p className="mt-2 text-xs text-slate-500">
              Plan limits are served dynamically from the backend; paid pricing tiers can be
              configured via environment variables.
            </p>

            <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white p-1 text-xs">
              <button
                type="button"
                onClick={() => setYearly(false)}
                className={`rounded-full px-4 py-1.5 font-medium transition ${
                  !yearly ? "bg-[#111827] text-white" : "text-slate-600"
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setYearly(true)}
                className={`rounded-full px-4 py-1.5 font-medium transition ${
                  yearly ? "bg-[#111827] text-white" : "text-slate-600"
                }`}
              >
                Yearly
              </button>
            </div>
          </div>

          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {plans.map((plan) => {
              const numericPrice = yearly ? plan.priceYearlyUsd : plan.priceMonthlyUsd;
              const priceDisplay =
                plan.tier === "FREE"
                  ? "$0"
                  : numericPrice !== null
                    ? `$${numericPrice}`
                    : plan.priceLabel;

              return (
                <div
                  key={plan.tier}
                  className={`flex flex-col justify-between rounded-2xl border p-7 ${
                    plan.recommended
                      ? "border-[#6366F1] bg-white shadow-xl shadow-indigo-500/10 ring-1 ring-[#6366F1]/20"
                      : "border-[#E2E8F0] bg-white"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold text-[#111827]">{plan.name}</h3>
                      {plan.recommended && <Badge tone="indigo">Recommended</Badge>}
                    </div>
                    <p className="mt-2 text-xs text-slate-600">{plan.tagline}</p>

                    <div className="mt-6 flex items-baseline gap-1.5">
                      <span className="text-3xl font-bold text-[#111827]">{priceDisplay}</span>
                      {numericPrice !== null && (
                        <span className="text-xs text-slate-500">
                          / {yearly ? "year" : "month"}
                        </span>
                      )}
                    </div>

                    <ul className="mt-6 space-y-2.5 border-t border-[#E2E8F0] pt-6 text-xs text-slate-700">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-center gap-2">
                          <Check className="h-4 w-4 shrink-0 text-[#10B981]" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-8">
                    <Link to="/register">
                      <Button
                        variant={plan.recommended ? "primary" : "secondary"}
                        className="w-full"
                      >
                        Get Started
                      </Button>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section id="faq" className="border-t border-[#E2E8F0] bg-white py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <Badge tone="neutral">FAQ</Badge>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#111827]">
              Frequently asked questions
            </h2>
          </div>

          <div className="mt-10 space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC]"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-semibold text-[#111827]"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-slate-500 transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <p className="border-t border-[#E2E8F0] bg-white px-5 py-4 text-xs leading-relaxed text-slate-600">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="bg-[#111827] py-20 text-white">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Bring Your Team&apos;s Best Work Together.
          </h2>
          <p className="mt-3 text-sm text-slate-300 sm:text-base">
            One workspace. Smarter collaboration. Better results.
          </p>
          <div className="mt-8 flex justify-center">
            <Link to="/register">
              <Button variant="primary" size="lg">
                Create Your Free Workspace
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
