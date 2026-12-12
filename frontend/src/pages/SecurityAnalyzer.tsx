import { useState, type ReactNode } from "react";
import { ArrowRight, Check, Copy, Download, FileSearch, FileType2, Fingerprint, Maximize2, ScanSearch, ShieldAlert, ShieldCheck, Weight, EyeOff } from "lucide-react";
import { PageHeader } from "@/components/ui/Brand";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { Alert, Badge } from "@/components/ui/Feedback";
import { Dropzone } from "@/components/ui/Dropzone";
import { ResultHeader, ResultIdle, ResultPanel } from "@/components/ui/Result";
import { analyzerApi } from "@/services/endpoints";
import { useToast } from "@/context/ToastContext";
import { useCopy } from "@/hooks/useCopy";
import { useImageFile } from "@/hooks/useImageFile";
import { getErrorMessage } from "@/utils/errors";
import { downloadText, formatBytes } from "@/utils/format";
import type { ScanReport, Severity } from "@/types";

const MAX_BYTES = 15 * 1024 * 1024;
const HASH_RE = /^[a-fA-F0-9]{64}$/;

const severityTone: Record<Severity, "neutral" | "brand" | "warning" | "danger"> = { info: "neutral", low: "brand", medium: "warning", high: "danger" };

const integrityLabel = {
  verified: { text: "Integrity verified", short: "Verified (SHA-256)", tone: "success" as const },
  mismatch: { text: "Integrity mismatch", short: "Mismatch", tone: "danger" as const },
  no_reference: { text: "No trusted reference available", short: "No trusted reference", tone: "neutral" as const },
};

function ReportRow({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 border-b border-brand-100 py-2.5 text-sm last:border-0">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-600">{icon}</span>
      <span className="text-slate-600">{label}</span>
      <span className="ml-auto break-all text-right font-semibold text-navy-900">{value}</span>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-brand-100 py-2 text-sm last:border-0">
      <span className="text-slate-600">{label}</span>
      <span className="break-all text-right font-medium text-navy-900">{value}</span>
    </div>
  );
}

/** Full details shown below the three summary panels once a scan has run. */
function ReportDetails({ report }: { report: ScanReport }) {
  const { copy, copied } = useCopy();
  const integrity = integrityLabel[report.integrity.status];
  const meta = Object.entries(report.metadata);

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-navy-900">Full report</h2>
        <Button size="sm" variant="secondary" icon={<Download className="h-4 w-4" />} onClick={() => downloadText(JSON.stringify(report, null, 2), `security-report-${report.file_name}.json`)}>
          Download report
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Integrity status" icon={<Fingerprint className="h-5 w-5" />} />
          <Badge tone={integrity.tone}>{integrity.text}</Badge>
          <p className="mt-3 text-sm text-slate-600">
            {report.integrity.status === "verified" && "The file's SHA-256 hash matches the trusted hash you provided."}
            {report.integrity.status === "mismatch" && "The file's SHA-256 hash does NOT match the trusted hash. The file has changed since the hash was recorded."}
            {report.integrity.status === "no_reference" && "No trusted hash was provided, so integrity could not be checked. Enter a hash recorded earlier to verify."}
          </p>
          <div className="mt-4 rounded-lg bg-lavender-50 p-3">
            <p className="text-xs font-medium text-slate-500">SHA-256 of this file</p>
            <div className="mt-1 flex items-start gap-2">
              <code className="min-w-0 flex-1 break-all text-xs text-navy-900">{report.sha256}</code>
              <button onClick={() => copy(report.sha256, "Hash copied")} aria-label="Copy hash" className="rounded-md p-1.5 text-slate-500 hover:bg-brand-100 hover:text-brand-700">
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
          </div>
          {report.integrity.trusted_hash && <p className="mt-2 break-all text-xs text-slate-500">Trusted hash: {report.integrity.trusted_hash}</p>}
        </Card>

        <Card>
          <CardHeader title="Metadata information" description="EXIF and embedded properties." icon={<FileSearch className="h-5 w-5" />} />
          {meta.length > 0 ? meta.map(([k, v]) => <DetailRow key={k} label={k} value={v} />) : <p className="text-sm text-slate-600">No EXIF metadata found in this file.</p>}
        </Card>

        <Card>
          <CardHeader title="Suspicious indicators" icon={<ShieldAlert className="h-5 w-5" />} />
          {report.indicators.length > 0 ? (
            <ul className="space-y-3">
              {report.indicators.map((i) => (
                <li key={i.name} className="rounded-lg bg-lavender-50 p-3">
                  <div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold text-navy-900">{i.name}</p><Badge tone={severityTone[i.severity]}>{i.severity}</Badge></div>
                  <p className="mt-1 text-sm text-slate-600">{i.description}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-600">No suspicious pixel patterns were flagged.</p>
          )}
          {report.lsb_analysis && report.lsb_analysis.length > 0 && (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead><tr className="text-slate-500"><th className="py-1 pr-3 font-medium">Channel</th><th className="py-1 pr-3 font-medium">LSB ones ratio</th><th className="py-1 font-medium">χ² p-value</th></tr></thead>
                <tbody>
                  {report.lsb_analysis.map((c) => (
                    <tr key={c.channel} className="border-t border-brand-100 text-navy-900"><td className="py-1 pr-3">{c.channel}</td><td className="py-1 pr-3">{c.ones_ratio.toFixed(4)}</td><td className="py-1">{c.chi_square_p_value.toFixed(4)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title="Analysis summary" icon={<ScanSearch className="h-5 w-5" />} />
          <p className="text-sm text-navy-800">{report.summary}</p>
        </Card>
      </div>
    </div>
  );
}

export default function SecurityAnalyzer() {
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const { info, error: imageError } = useImageFile(file);
  const [trusted, setTrusted] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ScanReport | null>(null);

  const trimmed = trusted.trim();
  const hashInvalid = trimmed !== "" && !HASH_RE.test(trimmed);

  const scan = async () => {
    setError(null);
    if (!file) return setError("Upload an image to analyze.");
    if (hashInvalid) return setError("The trusted hash must be a 64-character SHA-256 hex string.");
    setBusy(true);
    setReport(null);
    try {
      const r = await analyzerApi.scan(file, trimmed ? trimmed.toLowerCase() : undefined);
      setReport(r);
      toast.success("Analysis complete.");
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const flagged = report?.verdict === "possible_hidden_data";
  const integrity = report ? integrityLabel[report.integrity.status] : null;

  return (
    <>
      <PageHeader title="Security Analyzer" description="Analyze images for hidden data and check integrity." icon={<ScanSearch className="h-7 w-7" />} />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Upload */}
        <Card>
          <CardHeader title="Image to analyze" icon={<FileSearch className="h-5 w-5" />} />
          <div className="space-y-4">
            {error && <Alert tone="error">{error}</Alert>}
            <Dropzone
              file={file}
              onFile={(f) => {
                setFile(f);
                setReport(null);
                setError(null);
              }}
              accept="image/png,image/jpeg,.png,.jpg,.jpeg"
              extensions={["png", "jpg", "jpeg"]}
              maxBytes={MAX_BYTES}
              title="Upload Image"
              hint="Drag & drop or choose a file"
              supports="Supports: PNG, JPG, JPEG · up to 15 MB"
              onReject={setError}
            />
            {imageError && <Alert tone="error" title="Invalid image">{imageError}</Alert>}
            {info && <img src={info.url} alt="Preview" className="max-h-40 w-full rounded-xl border border-brand-100 bg-lavender-50 object-contain" />}
            <Input
              id="trusted-hash"
              label="Trusted SHA-256 hash (optional)"
              placeholder="64-character hex string"
              value={trusted}
              onChange={(e) => setTrusted(e.target.value)}
              error={hashInvalid ? "Must be 64 hexadecimal characters." : undefined}
              hint="Paste a hash recorded earlier to check the file hasn't changed."
              className="font-mono text-xs"
            />
            <Button size="lg" className="w-full" onClick={scan} loading={busy} disabled={!file || hashInvalid} iconRight={<ArrowRight className="h-5 w-5" />}>
              Analyze Image
            </Button>
          </div>
        </Card>

        {/* Analysis report */}
        <Card>
          <CardHeader
            title="Analysis Report"
            icon={<FileSearch className="h-5 w-5" />}
            action={report ? <Badge tone={flagged ? "warning" : "success"}>{flagged ? "Review" : "No indicators"}</Badge> : undefined}
          />
          {report && integrity ? (
            <div>
              <ReportRow icon={<FileType2 className="h-4 w-4" />} label="File Format" value={report.format} />
              <ReportRow icon={<Weight className="h-4 w-4" />} label="File Size" value={formatBytes(report.size_bytes)} />
              <ReportRow icon={<Maximize2 className="h-4 w-4" />} label="Dimensions" value={`${report.width} × ${report.height}`} />
              <ReportRow icon={<EyeOff className="h-4 w-4" />} label="Hidden Data" value={flagged ? "Possible indicators" : "Not detected"} />
              <ReportRow icon={<Fingerprint className="h-4 w-4" />} label="Integrity" value={integrity.short} />
            </div>
          ) : (
            <ResultIdle icon={<FileSearch className="h-7 w-7" />} title={busy ? "Analyzing…" : "Your report will appear here"} text="File format, size, dimensions, hidden-data indicators and integrity status." />
          )}
        </Card>

        {/* Result */}
        <ResultPanel state={report ? (flagged ? "warning" : "success") : "idle"} className="flex flex-col justify-center">
          {report ? (
            <div className="space-y-4 text-center">
              <ResultHeader tone={flagged ? "warning" : "success"} title={flagged ? "Possible Hidden-Data Indicators" : "No Suspicious Indicators Found"} />
              <p className="text-sm text-navy-800">
                {flagged
                  ? "Statistical analysis flagged patterns that can occur with hidden data. Review the details below — this is a hint, not proof."
                  : "Statistical analysis found no signs of hidden data. This is not a guarantee that the image is clean."}
              </p>
              <div className="flex items-center justify-center gap-2 text-xs text-slate-600">
                <ShieldCheck className="h-4 w-4" /> {report.file_name}
              </div>
            </div>
          ) : (
            <ResultIdle title="Analysis result" text="The verdict appears here after you analyze an image." />
          )}
        </ResultPanel>
      </div>

      <Alert tone="warning" className="mt-6" title="Limitations of statistical analysis">
        Steganalysis gives <strong>indicators, not proof</strong>. It can miss well-hidden data (false negatives) and can flag ordinary images such as noisy photos (false positives). Treat results as a starting point for investigation.
      </Alert>

      {report && <ReportDetails report={report} />}
    </>
  );
}
