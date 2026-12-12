import { motion } from "framer-motion";
import { CheckCircle2, FileText, FolderKanban, Sparkles, TrendingUp } from "lucide-react";

export function HeroDashboardPreview() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className="relative mx-auto w-full max-w-xl"
    >
      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl shadow-slate-900/10">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-slate-50/90 px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          </div>
          <span className="rounded-md bg-[#EEF2FF] px-2.5 py-0.5 text-[10px] font-medium text-[#4F46E5]">
            Workspace Preview · Product Launch
          </span>
          <span className="text-[10px] font-medium text-[#10B981]">● Live Sync</span>
        </div>

        <div className="grid gap-3 bg-[#F8FAFC] p-4 sm:grid-cols-12">
          <div className="space-y-3 sm:col-span-7">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-[#111827]">
                  <FolderKanban className="h-3.5 w-3.5 text-[#6366F1]" />
                  Project Progress
                </span>
                <span className="text-[11px] font-semibold text-[#10B981]">74% Complete</span>
              </div>
              <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full w-3/4 rounded-full bg-[#6366F1]" />
              </div>
              <div className="mt-3 space-y-1.5">
                {[
                  { title: "Finalize Q4 Architecture Spec", status: "In Review", tone: "bg-indigo-50 text-[#4F46E5]" },
                  { title: "Index Onboarding Knowledge Docs", status: "Completed", tone: "bg-emerald-50 text-[#10B981]" },
                  { title: "Prepare Sprint Release Checklist", status: "In Progress", tone: "bg-amber-50 text-amber-700" },
                ].map((t) => (
                  <div
                    key={t.title}
                    className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="flex items-center gap-1.5 truncate font-medium text-[#111827]">
                      <CheckCircle2 className="h-3 w-3 shrink-0 text-[#6366F1]" />
                      <span className="truncate">{t.title}</span>
                    </span>
                    <span className={`ml-2 shrink-0 rounded-full px-2 py-0.5 text-[9px] font-semibold ${t.tone}`}>
                      {t.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-2xs">
                <span className="flex items-center gap-1 text-[11px] font-semibold text-[#111827]">
                  <FileText className="h-3.5 w-3.5 text-[#60A5FA]" />
                  Recent Docs
                </span>
                <div className="mt-2 space-y-1.5 text-[10px] text-slate-600">
                  <div className="flex items-center justify-between rounded bg-slate-50 px-2 py-1">
                    <span className="truncate">Security_Spec.pdf</span>
                    <span className="text-[#10B981]">Indexed</span>
                  </div>
                  <div className="flex items-center justify-between rounded bg-slate-50 px-2 py-1">
                    <span className="truncate">Sprint_Notes.docx</span>
                    <span className="text-[#10B981]">Indexed</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-2xs">
                <span className="flex items-center gap-1 text-[11px] font-semibold text-[#111827]">
                  <TrendingUp className="h-3.5 w-3.5 text-[#10B981]" />
                  Team Activity
                </span>
                <div className="mt-2 space-y-1 text-[10px] text-slate-600">
                  <p className="truncate">• Maya updated task priority</p>
                  <p className="truncate">• Liam posted in #engineering</p>
                  <p className="truncate">• AI indexed 14 doc chunks</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-violet-200 bg-white p-3.5 shadow-2xs sm:col-span-5">
            <div>
              <div className="flex items-center gap-1.5 border-b border-slate-100 pb-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#7C3AED] text-white">
                  <Sparkles className="h-3 w-3" />
                </span>
                <span className="text-xs font-semibold text-[#111827]">AI Assistant</span>
              </div>

              <div className="mt-2.5 space-y-2 text-[10px]">
                <div className="rounded-lg bg-[#EEF2FF] p-2 text-[#172554]">
                  &ldquo;What deadlines are mentioned in our launch docs?&rdquo;
                </div>
                <div className="rounded-lg border border-slate-100 bg-slate-50 p-2 text-slate-700">
                  <p className="font-medium text-[#111827]">Key insights found:</p>
                  <p className="mt-1">• API freeze scheduled for Friday [1]</p>
                  <p>• Security sign-off due next Tuesday [2]</p>
                  <div className="mt-2 flex gap-1">
                    <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[9px] font-medium text-[#7C3AED]">
                      [1] Launch_Plan.pdf
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-3 rounded-lg border border-violet-200/80 bg-violet-50/70 p-2 text-[10px]">
              <p className="font-semibold text-[#7C3AED]">Productivity Insight</p>
              <p className="mt-0.5 text-slate-600">
                2 action items ready to review &amp; confirm as tasks.
              </p>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
