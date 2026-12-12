import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { ArrowRight, Check, Clock, Copy, Info, Link2, Lock, ShieldCheck, ShieldOff } from "lucide-react";
import { PageHeader } from "@/components/ui/Brand";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, PasswordInput, Select } from "@/components/ui/Field";
import { Alert, Badge } from "@/components/ui/Feedback";
import { Dropzone } from "@/components/ui/Dropzone";
import { ResultHeader, ResultIdle, ResultPanel } from "@/components/ui/Result";
import { sharingApi } from "@/services/endpoints";
import { useToast } from "@/context/ToastContext";
import { useCopy } from "@/hooks/useCopy";
import { getErrorMessage } from "@/utils/errors";
import { formatDateTime } from "@/utils/format";
import type { ExpiryOption, SharedLink } from "@/types";

const MAX_BYTES = 25 * 1024 * 1024;

const expiryOptions: { value: ExpiryOption; label: string }[] = [
  { value: "1h", label: "1 Hour" },
  { value: "24h", label: "1 Day" },
  { value: "7d", label: "7 Days" },
];

type AccessType = "one_time" | "multiple";

function shareUrl(token: string) {
  return `${window.location.origin}/share/${token}`;
}

function accessLabel(link: SharedLink) {
  if (link.one_time) return "One Time";
  return link.max_access ? `Up to ${link.max_access} accesses` : "Multiple Access";
}

function SettingRow({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="grid items-center gap-2 sm:grid-cols-[10rem_1fr] sm:gap-4">
      <div className="flex items-center gap-2.5 text-sm font-semibold text-navy-900">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-100 text-brand-600">{icon}</span>
        {label}
      </div>
      <div>{children}</div>
    </div>
  );
}

/** The newest link, shown in the green success panel with QR code and details. */
function LatestLink({ link, onRevoked }: { link: SharedLink; onRevoked: (id: string) => void }) {
  const toast = useToast();
  const { copy, copied } = useCopy();
  const [details, setDetails] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const url = shareUrl(link.token);

  const revoke = async () => {
    setRevoking(true);
    try {
      await sharingApi.revoke(link.id);
      toast.success("Link revoked. It can no longer be used.");
      onRevoked(link.id);
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setRevoking(false);
    }
  };

  return (
    <div className="space-y-5">
      <ResultHeader title="Link Generated Successfully!" />

      <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-white p-2 pl-3">
        <span className="min-w-0 flex-1 truncate text-sm text-navy-900">{url}</span>
        <Button size="sm" onClick={() => copy(url, "Sharing link copied")} icon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}>
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>

      <div className="flex items-center justify-center gap-5">
        <div className="rounded-xl border border-emerald-200 bg-white p-2.5">
          <QRCodeSVG value={url} size={116} level="M" marginSize={0} />
        </div>
        <p className="max-w-[8rem] text-sm font-semibold text-navy-900">Scan QR Code to share</p>
      </div>

      <Button variant="secondary" className="w-full" aria-expanded={details} onClick={() => setDetails((d) => !d)} icon={<Info className="h-4 w-4" />}>
        {details ? "Hide Link Details" : "View Link Details"}
      </Button>

      {details && (
        <div className="space-y-3 rounded-xl border border-emerald-200 bg-white p-4 text-sm">
          <div className="flex justify-between gap-3"><span className="text-slate-500">File</span><span className="truncate font-medium text-navy-900">{link.file_name}</span></div>
          <div className="flex justify-between gap-3"><span className="text-slate-500">Expires</span><span className="font-medium text-navy-900">{formatDateTime(link.expires_at)}</span></div>
          <div className="flex justify-between gap-3"><span className="text-slate-500">Access</span><span className="font-medium text-navy-900">{accessLabel(link)}</span></div>
          <div className="flex justify-between gap-3"><span className="text-slate-500">Password</span><span className="font-medium text-navy-900">{link.password_protected ? "Required" : "None"}</span></div>
          <Button variant="danger" size="sm" loading={revoking} onClick={revoke} icon={<ShieldOff className="h-4 w-4" />}>Revoke link</Button>
        </div>
      )}
    </div>
  );
}

function EarlierLink({ link, onRevoked }: { link: SharedLink; onRevoked: (id: string) => void }) {
  const toast = useToast();
  const { copy } = useCopy();
  const [revoking, setRevoking] = useState(false);

  const revoke = async () => {
    setRevoking(true);
    try {
      await sharingApi.revoke(link.id);
      toast.success("Link revoked.");
      onRevoked(link.id);
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setRevoking(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-brand-100 bg-lavender-50 p-3">
      <p className="min-w-0 flex-1 truncate text-sm font-medium text-navy-900">{link.file_name}</p>
      <Badge tone="brand"><Clock className="h-3 w-3" /> {formatDateTime(link.expires_at)}</Badge>
      <Badge tone={link.one_time ? "warning" : "neutral"}>{accessLabel(link)}</Badge>
      <Button size="sm" variant="secondary" onClick={() => copy(shareUrl(link.token), "Sharing link copied")} icon={<Copy className="h-4 w-4" />}>Copy</Button>
      <Button size="sm" variant="danger" loading={revoking} onClick={revoke} icon={<ShieldOff className="h-4 w-4" />}>Revoke</Button>
    </div>
  );
}

export default function SecureSharing() {
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [expiry, setExpiry] = useState<ExpiryOption>("24h");
  const [access, setAccess] = useState<AccessType>("one_time");
  const [maxAccess, setMaxAccess] = useState("5");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Links created during this visit (the API exposes create / access / revoke only). Newest first.
  const [links, setLinks] = useState<SharedLink[]>([]);

  const create = async () => {
    setError(null);
    if (!file) return setError("Choose a file to share.");
    const max = Number(maxAccess);
    if (access === "multiple" && (!Number.isInteger(max) || max < 2 || max > 1000)) {
      return setError("Maximum accesses must be a whole number between 2 and 1000.");
    }
    setBusy(true);
    try {
      const link = await sharingApi.create({
        file,
        expiry,
        oneTime: access === "one_time",
        maxAccess: access === "multiple" ? max : undefined,
        password: password || undefined,
      });
      setLinks((l) => [link, ...l]);
      setFile(null);
      setPassword("");
      toast.success("Secure link created.");
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = (id: string) => setLinks((ls) => ls.filter((x) => x.id !== id));
  const [latest, ...earlier] = links;

  return (
    <>
      <PageHeader title="Secure Sharing" description="Generate a shareable link for your encrypted content." icon={<Link2 className="h-7 w-7" />} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Share Settings" icon={<ShieldCheck className="h-5 w-5" />} />
          <div className="space-y-5">
            {error && <Alert tone="error">{error}</Alert>}
            <Dropzone
              file={file}
              onFile={setFile}
              accept=".cvault,.png,.jpg,.jpeg,.txt,.pdf,.zip"
              extensions={["cvault", "png", "jpg", "jpeg", "txt", "pdf", "zip"]}
              maxBytes={MAX_BYTES}
              title="Choose a file to share"
              hint="Encrypt it first on the Image Encryption page for end-to-end protection"
              supports="Supports: .cvault, PNG, JPG, TXT, PDF, ZIP · up to 25 MB"
              onReject={setError}
            />

            <SettingRow icon={<Clock className="h-4 w-4" />} label="Expiry Time">
              <Select id="expiry" aria-label="Expiry time" value={expiry} onChange={(e) => setExpiry(e.target.value as ExpiryOption)}>
                {expiryOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
            </SettingRow>

            <SettingRow icon={<ShieldCheck className="h-4 w-4" />} label="Access Type">
              <Select id="access" aria-label="Access type" value={access} onChange={(e) => setAccess(e.target.value as AccessType)}>
                <option value="one_time">One Time</option>
                <option value="multiple">Multiple Access</option>
              </Select>
            </SettingRow>

            {access === "multiple" && (
              <SettingRow icon={<Copy className="h-4 w-4" />} label="Max Accesses">
                <Input id="max-access" type="number" min={2} max={1000} aria-label="Maximum accesses" value={maxAccess} onChange={(e) => setMaxAccess(e.target.value)} />
              </SettingRow>
            )}

            <SettingRow icon={<Lock className="h-4 w-4" />} label="Password (Optional)">
              <PasswordInput id="share-password" aria-label="Access password (optional)" autoComplete="off" placeholder="Require a password to open" value={password} onChange={(e) => setPassword(e.target.value)} />
            </SettingRow>

            <Button size="lg" className="w-full" loading={busy} disabled={!file} onClick={create} iconRight={<ArrowRight className="h-5 w-5" />}>
              Generate Secure Link
            </Button>
          </div>
        </Card>

        <div className="space-y-6">
          <ResultPanel state={latest ? "success" : "idle"}>
            {latest ? (
              <LatestLink key={latest.id} link={latest} onRevoked={remove} />
            ) : (
              <ResultIdle icon={<Link2 className="h-7 w-7" />} title="Your secure link will appear here" text="Expiry, access limits and revocation are enforced by the server." />
            )}
          </ResultPanel>

          {earlier.length > 0 && (
            <Card>
              <CardHeader title="Earlier links this session" />
              <div className="space-y-3">
                {earlier.map((l) => <EarlierLink key={l.id} link={l} onRevoked={remove} />)}
              </div>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
