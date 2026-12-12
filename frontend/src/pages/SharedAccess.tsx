import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Download, Lock } from "lucide-react";
import { Logo } from "@/components/ui/Brand";
import { Button } from "@/components/ui/Button";
import { PasswordInput } from "@/components/ui/Field";
import { Alert } from "@/components/ui/Feedback";
import { sharingApi } from "@/services/endpoints";
import { getErrorMessage } from "@/utils/errors";
import { downloadBlob } from "@/utils/format";

/** Public page opened from a sharing link: /share/:token */
export default function SharedAccess() {
  const { token = "" } = useParams();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const open = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await sharingApi.access(token, password);
      downloadBlob(res.blob, res.fileName ?? "shared-file");
      setDone(true);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4">
      <Logo />
      <div className="card-light mt-8 w-full max-w-md p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-indigo-600 text-white"><Lock className="h-5 w-5" /></span>
          <div>
            <h1 className="text-lg font-semibold text-navy-900">Secure shared file</h1>
            <p className="text-sm text-slate-600">Someone shared a file with you via CipherVault.</p>
          </div>
        </div>
        <div className="mt-6 space-y-4">
          {error && <Alert tone="error">{error}</Alert>}
          {done && <Alert tone="success">Your download has started. One-time links cannot be opened again.</Alert>}
          <PasswordInput id="access-password" label="Password (if the sender set one)" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button onClick={open} loading={busy} icon={<Download className="h-4 w-4" />} className="w-full">Download file</Button>
          <p className="text-xs text-slate-500">Links can expire, be limited to a number of uses, or be revoked by the sender.</p>
        </div>
      </div>
      <Link to="/" className="mt-6 text-sm text-slate-500 hover:text-slate-300">← CipherVault home</Link>
    </div>
  );
}
