import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  ChevronRight,
  FileLock2,
  Image as ImageIcon,
  Layers,
  MessageCircle,
  ScanSearch,
  Share2,
  ShieldCheck,
  Type,
  type LucideIcon,
} from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { Alert, EmptyState } from "@/components/ui/Feedback";
import { StatCard } from "@/components/ui/Brand";
import { OperationIcon } from "@/components/ui/OperationIcon";
import { Button } from "@/components/ui/Button";
import { LockStack, ShieldHero } from "@/components/illustrations/Illustrations";
import { useAuth } from "@/context/AuthContext";
import { dashboardApi } from "@/services/endpoints";
import { getErrorMessage } from "@/utils/errors";
import { activityTitle, timeAgo } from "@/utils/format";
import type { DashboardStats } from "@/types";

const quickActions: { to: string; label: string; icon: LucideIcon }[] = [
  { to: "/text-encryption", label: "Encrypt Text", icon: Type },
  { to: "/steganography", label: "Hide Message in Image", icon: Layers },
  { to: "/image-encryption", label: "Encrypt Image", icon: FileLock2 },
  { to: "/sharing", label: "Generate Secure Link", icon: Share2 },
  { to: "/analyzer", label: "Analyze Image", icon: ScanSearch },
];

function OverviewRow({ label, value }: { label: string; value: number | undefined }) {
  return (
    <div className="flex items-center justify-between py-1.5 text-sm">
      <span className="text-slate-600">{label}</span>
      <span className="font-semibold text-navy-900">{value === undefined ? "—" : value.toLocaleString()}</span>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    dashboardApi
      .stats()
      .then((s) => active && setStats(s))
      .catch((e) => active && setError(getErrorMessage(e)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const o = stats?.overview;
  const daily = stats?.daily_activity ?? [];
  const maxDaily = Math.max(1, ...daily.map((d) => d.count));
  const firstName = (user?.username ?? "there").split(/[\s_]/)[0];

  return (
    <>
      {/* Hero */}
      <section className="relative">
        <ShieldHero className="pointer-events-none absolute -top-6 right-0 hidden h-72 w-72 md:block lg:h-80 lg:w-80" />
        <div className="relative max-w-xl">
          <h1 className="text-3xl font-bold text-white sm:text-4xl">Welcome back, {firstName}! 👋</h1>
          <p className="mt-2 text-slate-300">Your secure hub for encryption and privacy.</p>
        </div>

        {error && (
          <Alert tone="warning" className="relative mt-6 md:max-w-[calc(100%-18rem)]" title="Statistics unavailable">
            {error} Numbers are shown as "—" rather than made up.
          </Alert>
        )}

        <div className="relative mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4 lg:pr-52">
          <StatCard label="Messages Encrypted" value={stats?.total_messages_encrypted ?? null} icon={<MessageCircle />} loading={loading} accent="blue" />
          <StatCard label="Images Processed" value={stats?.total_images_processed ?? null} icon={<ImageIcon />} loading={loading} accent="purple" />
          <StatCard label="Secure Links" value={stats?.total_links_generated ?? null} icon={<Share2 />} loading={loading} accent="sky" />
          <StatCard label="Security Scans" value={stats?.total_security_scans ?? null} icon={<ShieldCheck />} loading={loading} accent="green" />
        </div>
      </section>

      {/* Quick actions */}
      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold text-white">Quick actions</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {quickActions.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} className="glass group flex items-center gap-3 rounded-2xl p-3.5 transition hover:-translate-y-0.5 hover:border-brand-400/50 hover:bg-white/10">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-indigo-600 text-white">
                <Icon className="h-5 w-5" />
              </span>
              <span className="text-sm font-medium text-white">{label}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Recent activity + promo */}
      <div className="mt-8 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader
            title="Recent Activity"
            icon={<Activity className="h-5 w-5" />}
            action={
              <Link to="/history" className="flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
                View All <ArrowRight className="h-4 w-4" />
              </Link>
            }
          />
          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500">Loading…</p>
          ) : stats && stats.recent_activities.length > 0 ? (
            <ul className="divide-y divide-brand-100">
              {stats.recent_activities.map((a) => (
                <li key={a.id}>
                  <Link to="/history" className="flex items-center gap-3 py-3 transition hover:bg-lavender-50">
                    <OperationIcon operation={a.operation} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-navy-900">
                        {activityTitle(a.operation, a.status)}
                      </p>
                      <p className="text-xs text-slate-500">{timeAgo(a.created_at)}</p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={<Activity className="h-5 w-5" />}
              title="No activity yet"
              description={error ? "Activity will appear here once the backend is connected." : "Run your first operation and it will show up here."}
            />
          )}
        </Card>

        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-navy-700 via-navy-800 to-navy-950 p-6 shadow-soft lg:col-span-2">
          <div className="relative z-10 max-w-[15rem]">
            <h2 className="text-xl font-bold text-white">Hide. Encrypt. Share Securely.</h2>
            <p className="mt-2 text-sm text-slate-300">Advanced cryptography &amp; steganography in one place.</p>
            <Link to="/steganography" className="mt-5 inline-block">
              <Button iconRight={<ArrowRight className="h-4 w-4" />}>Explore Features</Button>
            </Link>
          </div>
          <LockStack className="pointer-events-none absolute -bottom-6 -right-10 h-56 w-72" />
        </div>
      </div>

      {/* Security overview */}
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader title="Security overview" description="Counts from your stored records." icon={<ScanSearch className="h-5 w-5" />} />
          <div className="space-y-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">Encryption activity</p>
              <OverviewRow label="Texts encrypted" value={o?.text_encrypt} />
              <OverviewRow label="Texts decrypted" value={o?.text_decrypt} />
            </div>
            <div className="border-t border-brand-100 pt-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">File processing</p>
              <OverviewRow label="Images encoded / extracted" value={o ? o.image_encode + o.image_extract : undefined} />
              <OverviewRow label="Images encrypted / decrypted" value={o ? o.image_encrypt + o.image_decrypt : undefined} />
            </div>
            <div className="border-t border-brand-100 pt-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">Recent security scans</p>
              <OverviewRow label="Scans run" value={o?.scans_total} />
              <OverviewRow label="Flagged with indicators" value={o?.scans_flagged} />
            </div>
            <div className="border-t border-brand-100 pt-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">Sharing activity</p>
              <OverviewRow label="Links created" value={o?.links_created} />
              <OverviewRow label="Links currently active" value={o?.links_active} />
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader title="Activity over the last 7 days" description="Number of operations per day." />
          {daily.length > 0 ? (
            <div className="flex h-48 items-end gap-2 sm:gap-4" role="img" aria-label="Bar chart of daily operations">
              {daily.map((d) => (
                <div key={d.date} className="flex h-full flex-1 flex-col items-center gap-2">
                  <span className="text-xs font-medium text-navy-800">{d.count}</span>
                  <div className="flex w-full flex-1 items-end">
                    <div className="w-full rounded-t-lg bg-gradient-to-t from-brand-600 to-indigo-400" style={{ height: `${Math.max(4, (d.count / maxDaily) * 100)}%` }} />
                  </div>
                  <span className="text-[11px] text-slate-500">{new Date(d.date).toLocaleDateString(undefined, { weekday: "short" })}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-12 text-center text-sm text-slate-500">{loading ? "Loading…" : "No data to chart yet."}</p>
          )}
        </Card>
      </div>
    </>
  );
}
