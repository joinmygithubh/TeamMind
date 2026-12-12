import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Eye, FileText, Folder, Sparkles, Trash2, Upload, X } from "lucide-react";
import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Button } from "../components/common/Button";
import { useToastStore } from "../components/common/Toast";
import { Badge, Card, EmptyState } from "../components/common/UiPrimitives";
import { usePermissionCheck } from "../hooks/usePermissions";
import { api } from "../services/api";
import type { DocumentItem, OrganizationSummary } from "../types";

export function DocumentsPage() {
  const { activeOrg } = useOutletContext<{ activeOrg?: OrganizationSummary }>();
  const { can } = usePermissionCheck(activeOrg);
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);

  const [folderFilter, setFolderFilter] = useState("");
  const [search, setSearch] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [folderInput, setFolderInput] = useState("Architecture");
  const [accessLevel, setAccessLevel] = useState<"ORG" | "PROJECT" | "RESTRICTED">("ORG");
  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);
  const [summaryText, setSummaryText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const docsQuery = useQuery({
    queryKey: ["documents", activeOrg?.id, folderFilter, search],
    enabled: Boolean(activeOrg?.id),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (folderFilter) params.set("folder", folderFilter);
      if (search.trim()) params.set("q", search.trim());
      const res = await api.get<{ data: DocumentItem[] }>(`/documents?${params.toString()}`);
      return res.data.data;
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!file) return;
      const form = new FormData();
      form.append("file", file);
      form.append("title", file.name);
      form.append("folder", folderInput);
      form.append("accessLevel", accessLevel);
      await api.post("/documents/upload", form);
    },
    onSuccess: () => {
      setFile(null);
      setError(null);
      pushToast("Document uploaded & queued for indexing", "success");
      queryClient.invalidateQueries({ queryKey: ["documents"] });
    },
    onError: (err: unknown) => {
      setError(
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message ?? "Upload failed"
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/documents/${id}`);
    },
    onSuccess: () => {
      pushToast("Document deleted", "info");
      queryClient.invalidateQueries({ queryKey: ["documents"] });
    },
  });

  const summarizeMutation = useMutation({
    mutationFn: async (documentId: string) => {
      const res = await api.post<{ data: { summary: string } }>("/ai/summarize-document", {
        documentId,
      });
      return res.data.data.summary;
    },
    onSuccess: (summary) => setSummaryText(summary),
  });

  const folders = Array.from(new Set((docsQuery.data ?? []).map((d) => d.folder)));

  async function handleDownload(doc: DocumentItem) {
    const res = await api.get(`/documents/${doc.id}/download`, { responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = doc.fileName;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
            Document Knowledge Base
          </h1>
          <p className="text-xs text-slate-500">
            Upload PDF, DOCX, TXT, CSV, or images — indexed into MongoDB Atlas Vector Search
          </p>
        </div>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search documents..."
          className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs text-[#111827]"
        />
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      {can("document:upload") && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            uploadMutation.mutate();
          }}
          className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 text-xs shadow-2xs"
        >
          <input
            type="file"
            accept=".pdf,.docx,.txt,.csv,.md,.png,.jpg,.jpeg,.webp"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="text-slate-600"
          />
          <input
            value={folderInput}
            onChange={(e) => setFolderInput(e.target.value)}
            placeholder="Folder"
            className="w-36 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[#111827]"
          />
          <select
            value={accessLevel}
            onChange={(e) => setAccessLevel(e.target.value as typeof accessLevel)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[#111827]"
          >
            <option value="ORG">Org-wide Access</option>
            <option value="PROJECT">Project Scope</option>
            <option value="RESTRICTED">Restricted Access</option>
          </select>
          <Button type="submit" disabled={!file} loading={uploadMutation.isPending} size="sm">
            <Upload className="h-3.5 w-3.5" />
            Upload &amp; Index
          </Button>
        </form>
      )}

      <div className="flex flex-wrap gap-2 text-xs">
        <button
          type="button"
          onClick={() => setFolderFilter("")}
          className={`rounded-xl border px-3 py-1.5 font-medium ${
            !folderFilter
              ? "border-[#6366F1] bg-[#EEF2FF] text-[#4F46E5]"
              : "border-[#E2E8F0] bg-white text-slate-600"
          }`}
        >
          All Folders
        </button>
        {folders.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFolderFilter(f)}
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-medium ${
              folderFilter === f
                ? "border-[#6366F1] bg-[#EEF2FF] text-[#4F46E5]"
                : "border-[#E2E8F0] bg-white text-slate-600"
            }`}
          >
            <Folder className="h-3.5 w-3.5" /> {f}
          </button>
        ))}
      </div>

      {docsQuery.data?.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="No documents found"
          description="Upload a file above to extract text, generate embeddings, and ask questions with AI."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {(docsQuery.data ?? []).map((doc) => (
            <Card key={doc.id} hover className="flex flex-col justify-between p-4 text-xs">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 shrink-0 text-[#6366F1]" />
                    <span className="font-semibold text-[#111827]">{doc.title}</span>
                  </div>
                  <Badge
                    tone={
                      doc.status === "INDEXED"
                        ? "emerald"
                        : doc.status === "FAILED"
                          ? "rose"
                          : "amber"
                    }
                  >
                    {doc.status}
                  </Badge>
                </div>
                <p className="mt-2 text-[11px] text-slate-500">
                  {doc.folder} · {doc.chunkCount} chunks · {doc.accessLevel}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-3">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewDoc(doc);
                      setSummaryText(null);
                    }}
                    className="flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-indigo-300"
                  >
                    <Eye className="h-3 w-3" /> Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(doc)}
                    className="flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-indigo-300"
                  >
                    <Download className="h-3 w-3" /> Download
                  </button>
                </div>
                {can("document:delete") && (
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(doc.id)}
                    className="text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#111827]">{previewDoc.title}</h3>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-3 flex justify-end">
              <Button
                variant="ai"
                size="sm"
                loading={summarizeMutation.isPending}
                onClick={() => summarizeMutation.mutate(previewDoc.id)}
              >
                <Sparkles className="h-3.5 w-3.5" />
                AI Summarize Document
              </Button>
            </div>

            {summaryText && (
              <div className="mb-3 rounded-xl border border-violet-200 bg-violet-50 p-3 text-xs text-slate-800">
                {summaryText}
              </div>
            )}

            <pre className="max-h-80 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 font-sans text-xs text-slate-700">
              {previewDoc.extractedText || "Text extraction pending or binary preview."}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
