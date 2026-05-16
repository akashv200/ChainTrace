import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ListChecks, ShieldCheck } from "lucide-react";
import Card from "../components/common/Card";
import Badge from "../components/common/Badge";
import AuditTrailPanel from "../components/audit/AuditTrailPanel";
import { getAccessTokenPayload } from "../lib/session";

export default function AuditTrailPage() {
  const session = useMemo(() => getAccessTokenPayload(), []);
  const canViewAuditTrail = Boolean(session);

  if (!canViewAuditTrail) {
    return (
      <main className="mx-auto flex min-h-[70vh] w-full max-w-4xl items-center px-4 py-10 sm:px-6">
        <Card className="w-full text-center">
          <ShieldCheck className="mx-auto h-12 w-12 text-red-500" />
          <h1 className="mt-4 text-2xl font-semibold text-slate-900 dark:text-slate-100">Audit trail access restricted</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Sign in to review the audit trail for your account or organization.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link
              to="/workflows"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:border-brand-blue hover:text-brand-blue dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              Open Workflow Center
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex h-11 items-center justify-center rounded-xl bg-brand-gradient px-5 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl"
            >
              Open Dashboard
            </Link>
          </div>
        </Card>
      </main>
    );
  }

  const currentRole = session?.role ?? "guest";

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-6">
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="inline-flex items-center gap-2 rounded-full border border-brand-blue/20 bg-brand-blue/5 px-3 py-1 text-xs font-semibold text-brand-blue">
          <ListChecks className="h-4 w-4" />
          Audit Trail
        </div>
        <h1 className="mt-4 text-3xl font-semibold text-slate-900 dark:text-slate-100">Compliance review and immutable activity history</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-600 dark:text-slate-300">
          Review platform actions, track evidence across the ecosystem, and jump back into the workflow map when you need a broader role overview.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Badge variant="info">{currentRole.replace(/_/g, " ")}</Badge>
          <Badge variant="secondary">Read only</Badge>
          <Badge variant="secondary">Compliance review</Badge>
        </div>
      </section>

      <div className="mt-8">
        <AuditTrailPanel
          title="Latest audit entries"
          description="Search across the latest immutable records, actor roles, and resource activity."
          limit={50}
          footerTo="/workflows"
          footerLabel="Back to Workflow Center"
        />
      </div>
    </main>
  );
}
