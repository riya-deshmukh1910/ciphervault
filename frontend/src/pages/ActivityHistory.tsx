import { Fragment, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Eye, EyeOff, History, Search } from "lucide-react";
import { PageHeader } from "@/components/ui/Brand";
import { Card } from "@/components/ui/Card";
import { Input, Select } from "@/components/ui/Field";
import { Alert, Badge, EmptyState, Spinner } from "@/components/ui/Feedback";
import { OperationIcon } from "@/components/ui/OperationIcon";
import { historyApi } from "@/services/endpoints";
import { getErrorMessage } from "@/utils/errors";
import { OPERATION_LABELS, formatDateTime } from "@/utils/format";
import { cn } from "@/utils/cn";
import type { ActivityItem, ActivityStatus, HistoryCategory } from "@/types";

const categories: { id: HistoryCategory | ""; label: string }[] = [
  { id: "", label: "All" },
  { id: "text", label: "Text" },
  { id: "image", label: "Image" },
  { id: "sharing", label: "Sharing" },
  { id: "analysis", label: "Analysis" },
];

export default function ActivityHistory() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [category, setCategory] = useState<HistoryCategory | "">("");
  const [status, setStatus] = useState<ActivityStatus | "">("");
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  // Keep the search box in sync when the top-bar search navigates here.
  const urlQ = params.get("q") ?? "";
  useEffect(() => setQ(urlQ), [urlQ]);

  // Re-fetch (debounced) whenever a filter changes.
  useEffect(() => {
    let active = true;
    setLoading(true);
    const t = setTimeout(() => {
      historyApi
        .list({ q: q.trim(), category, status })
        .then((data) => {
          if (!active) return;
          setItems(data);
          setError(null);
        })
        .catch((e) => {
          if (!active) return;
          setItems([]);
          setError(getErrorMessage(e));
        })
        .finally(() => active && setLoading(false));
    }, 300);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [q, category, status]);

  const filtersActive = q.trim() !== "" || category !== "" || status !== "";

  return (
    <>
      <PageHeader
        title="Activity History"
        description="Track your recent encryption, steganography and sharing activities."
        icon={<History className="h-7 w-7" />}
        actions={
          <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <button
                key={c.id || "all"}
                onClick={() => setCategory(c.id)}
                aria-pressed={category === c.id}
                className={cn(
                  "rounded-lg border px-4 py-1.5 text-sm font-semibold transition",
                  category === c.id ? "border-brand-600 bg-brand-600 text-white shadow-md shadow-brand-700/30" : "border-brand-100 bg-white text-slate-600 hover:text-brand-700",
                )}
              >
                {c.label}
              </button>
            ))}
          </div>
        }
      />

      <Card>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <Input
              id="history-search"
              aria-label="Search history"
              placeholder="Search by file name or details"
              leading={<Search className="h-4 w-4" />}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setParams(e.target.value ? { q: e.target.value } : {}, { replace: true });
              }}
            />
          </div>
          <Select id="history-status" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as ActivityStatus | "")}>
            <option value="">Any status</option>
            <option value="success">Success</option>
            <option value="failed">Failed</option>
          </Select>
        </div>

        <div className="mt-6">
          {error && <Alert tone="error" className="mb-4">{error}</Alert>}
          {loading ? (
            <div className="flex justify-center py-12"><Spinner className="h-7 w-7" /></div>
          ) : items.length === 0 ? (
            <EmptyState icon={<History className="h-5 w-5" />} title={filtersActive ? "No matching activity" : "No activity yet"} description={filtersActive ? "Try clearing or changing your filters." : "Your operations will be listed here. Messages, passwords and keys are never recorded."} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead>
                  <tr className="border-b border-brand-100 text-xs font-semibold text-slate-500">
                    <th className="py-3 pr-4">Date &amp; Time</th>
                    <th className="py-3 pr-4">Feature</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 pr-4">File</th>
                    <th className="py-3 pr-4">Details</th>
                    <th className="py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((a) => {
                    const open = openId === a.id;
                    return (
                      <Fragment key={a.id}>
                        <tr className="border-b border-brand-100/70">
                          <td className="whitespace-nowrap py-3 pr-4 text-slate-600">{formatDateTime(a.created_at)}</td>
                          <td className="py-3 pr-4">
                            <div className="flex items-center gap-2.5">
                              <OperationIcon operation={a.operation} />
                              <span className="font-medium text-navy-900">{OPERATION_LABELS[a.operation]}</span>
                            </div>
                          </td>
                          <td className="py-3 pr-4"><Badge tone={a.status === "success" ? "success" : "danger"}>{a.status === "success" ? "Success" : "Failed"}</Badge></td>
                          <td className="max-w-[9rem] truncate py-3 pr-4 text-slate-600">{a.file_name ?? "—"}</td>
                          <td className="max-w-[12rem] truncate py-3 pr-4 text-slate-600">{a.details ?? "—"}</td>
                          <td className="py-3 text-right">
                            <button
                              onClick={() => setOpenId(open ? null : a.id)}
                              aria-expanded={open}
                              aria-label={open ? "Hide details" : "View details"}
                              className="rounded-lg p-2 text-slate-500 hover:bg-brand-100 hover:text-brand-700"
                            >
                              {open ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </td>
                        </tr>
                        {open && (
                          <tr className="border-b border-brand-100/70 bg-lavender-50">
                            <td colSpan={6} className="px-4 py-3 text-sm text-slate-700">
                              <dl className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
                                <div className="flex gap-2"><dt className="text-slate-500">Operation:</dt><dd className="font-medium text-navy-900">{OPERATION_LABELS[a.operation]}</dd></div>
                                <div className="flex gap-2"><dt className="text-slate-500">Status:</dt><dd className="font-medium text-navy-900">{a.status === "success" ? "Success" : "Failed"}</dd></div>
                                <div className="flex gap-2"><dt className="text-slate-500">File:</dt><dd className="break-all font-medium text-navy-900">{a.file_name ?? "—"}</dd></div>
                                <div className="flex gap-2"><dt className="text-slate-500">Record ID:</dt><dd className="break-all font-mono text-xs text-navy-900">{a.id}</dd></div>
                                <div className="flex gap-2 sm:col-span-2"><dt className="text-slate-500">Details:</dt><dd className="font-medium text-navy-900">{a.details ?? "—"}</dd></div>
                              </dl>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Card>
    </>
  );
}
