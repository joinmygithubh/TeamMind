import { ArrowRight, Check, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../../components/common/Button";
import { Badge, Card } from "../../components/common/UiPrimitives";
import { PublicFooter } from "../../components/public/PublicFooter";
import { PublicNavbar } from "../../components/public/PublicNavbar";
import { HomePage } from "./HomePage";

export function FeaturesPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#111827]">
      <PublicNavbar />
      <main className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <Badge tone="indigo">
            <Sparkles className="h-3 w-3" /> Feature Deep Dive
          </Badge>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-[#111827]">
            Every tool your team needs, connected by AI
          </h1>
          <p className="mt-3 text-sm text-slate-600 sm:text-base">
            From Kanban execution to MongoDB Atlas Vector Search RAG, every feature honors strict
            organization isolation and role-based access control.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {[
            {
              title: "Projects, Kanban, List & Calendar",
              items: [
                "Drag-and-drop Kanban across Backlog, To Do, In Progress, In Review, Completed",
                "Task assignments, priorities, deadlines, comments, and history",
                "Real-time updates over Socket.IO",
              ],
            },
            {
              title: "AI Workspace Assistant & Vector RAG",
              items: [
                "Streaming SSE answers grounded in authorized documents",
                "Inline citations and document-level access filtering",
                "AI task suggestions with mandatory user confirmation",
              ],
            },
            {
              title: "Centralized Document Management",
              items: [
                "Upload PDF, DOCX, TXT, CSV, and images",
                "Folder organization, search, preview, and secure downloads",
                "Background chunking & embedding status tracking",
              ],
            },
            {
              title: "Multi-Tenant Security & Billing",
              items: [
                "6 organization roles from Viewer to Super Admin",
                "JWT access tokens + rotating HTTP-only refresh cookies",
                "Plan limits and Stripe subscription workflows",
              ],
            },
          ].map((block) => (
            <Card key={block.title} className="p-6">
              <h2 className="text-lg font-semibold text-[#111827]">{block.title}</h2>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
                {block.items.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>

        <div className="mt-12 text-center">
          <Link to="/register">
            <Button size="lg">
              Get Started Free <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

export function PricingPage() {
  return <HomePage />;
}

export function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#111827]">
      <PublicNavbar />
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-bold">Privacy Policy</h1>
        <div className="mt-6 space-y-4 text-sm leading-relaxed text-slate-600">
          <p>
            TeamMind isolates all workspace projects, tasks, documents, vector embeddings, and
            discussions strictly by organization identifier (`organizationId`).
          </p>
          <p>
            Authentication relies on short-lived access tokens held in memory and HTTP-only refresh
            cookies with rotation and reuse detection. Uploaded documents are never shared across
            organizations or used outside authorized tenant queries.
          </p>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#111827]">
      <PublicNavbar />
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-bold">Terms of Service</h1>
        <div className="mt-6 space-y-4 text-sm leading-relaxed text-slate-600">
          <p>
            By creating a TeamMind organization workspace, you agree to manage member permissions
            responsibly and upload only authorized workspace materials.
          </p>
          <p>
            AI responses and task drafts are generated as assistive previews and require user review
            before creating or modifying workspace records.
          </p>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
