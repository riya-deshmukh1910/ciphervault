import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut, Plug, Settings as SettingsIcon, ShieldCheck, User } from "lucide-react";
import { PageHeader } from "@/components/ui/Brand";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Alert, Badge } from "@/components/ui/Feedback";
import { useAuth } from "@/context/AuthContext";
import { API_BASE_URL } from "@/services/api";
import { healthApi } from "@/services/endpoints";
import { getErrorMessage } from "@/utils/errors";
import { formatDateTime } from "@/utils/format";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-brand-200/70 py-2.5 text-sm last:border-0">
      <span className="text-slate-600">{label}</span>
      <span className="break-all text-right font-medium text-navy-900">{value}</span>
    </div>
  );
}

export default function Settings() {
  const { user, logout, isPreview } = useAuth();
  const navigate = useNavigate();
  const [checking, setChecking] = useState(false);
  const [health, setHealth] = useState<{ ok: boolean; message: string } | null>(null);

  const testConnection = async () => {
    setChecking(true);
    setHealth(null);
    try {
      const res = await healthApi.check();
      setHealth({ ok: true, message: `Backend responded: ${res.status}` });
    } catch (e) {
      setHealth({ ok: false, message: getErrorMessage(e) });
    } finally {
      setChecking(false);
    }
  };

  return (
    <>
      <PageHeader title="Settings" description="Your profile, session and connection details." icon={<SettingsIcon className="h-6 w-6" />} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Profile" icon={<User className="h-5 w-5" />} action={isPreview ? <Badge tone="warning">Preview</Badge> : undefined} />
          <Row label="Username" value={user?.username ?? "—"} />
          <Row label="Email" value={user?.email ?? "—"} />
          {user?.created_at && <Row label="Member since" value={formatDateTime(user.created_at)} />}
        </Card>

        <Card>
          <CardHeader title="Session" description="Sign out to clear your session from this browser." icon={<ShieldCheck className="h-5 w-5" />} />
          <p className="mb-4 text-sm text-slate-600">Your login token is kept in this browser only and sent with each request. Signing out removes it.</p>
          <Button variant="danger" icon={<LogOut className="h-4 w-4" />} onClick={() => { logout(); navigate("/login"); }}>Sign out</Button>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Backend connection" description="Check that this app can reach the CipherVault API." icon={<Plug className="h-5 w-5" />} />
          <Row label="API base URL" value={API_BASE_URL} />
          <div className="mt-4 space-y-3">
            <Button variant="secondary" loading={checking} onClick={testConnection}>Test connection</Button>
            {health && <Alert tone={health.ok ? "success" : "error"}>{health.message}</Alert>}
          </div>
        </Card>
      </div>
    </>
  );
}
