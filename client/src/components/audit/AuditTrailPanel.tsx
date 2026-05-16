import { useEffect, useMemo, useState } from "react";
import { ArrowRight, RefreshCw, Search } from "lucide-react";
import { Link } from "react-router-dom";
import Card from "../common/Card";
import Badge from "../common/Badge";
import Button from "../common/Button";
import { api, type AuditLogRecord } from "../../services/api";
import { formatDate, truncateHash } from "../../lib/utils";

function variantForAction(action: string) {
  if (/(delete|reject|revoke|fail|error)/i.test(action)) return "danger";
  if (/(approve|create|complete|submit|register|update|deliver|forge)/i.test(action)) return "success";
  if (/(read|view|list|inspect|verify|audit)/i.test(action)) return "info";
  return "secondary";
}

function variantForResource(resourceType: string) {
  if (resourceType === "checkpoint") return "warning";
  if (resourceType === "notification") return "info";
  if (resourceType === "product") return "success";
  if (resourceType === "user") return "secondary";
  return "default";
}

export default function AuditTrailPanel({
  title,
  description,
  limit = 8,
  footerTo,
  footerLabel
}: {
  title: string;
  description: string;
  limit?: number;
  footerTo?: string;
  footerLabel?: string;
}) {
  const [entries, setEntries] = useState<AuditLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selectedLimit, setSelectedLimit] = useState(limit);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadEntries() {
      setLoading(true);
      setError(null);

      try {
        const rows = await api.listAuditLogs({ limit: selectedLimit });
        if (!cancelled) {
          setEntries(rows);
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(err.message || "Failed to load audit trail.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadEntries();

    return () => {
      cancelled = true;
    };
  }, [selectedLimit, refreshTick]);

  const visibleEntries = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return entries;

    return entries.filter((entry) => {
      const searchable = [
        entry.action,
        entry.actorName ?? "",
        entry.actorEmail,
        entry.actorRole,
        entry.resourceType,
        entry.resourceId,
        entry.companyName ?? "",
        JSON.stringify(entry.metadata ?? {})
      ].join(" ").toLowerCase();
      return searchable.includes(query);
    });
  }, [entries, search]);

  return (
    <Card className="overflow-hidden p-0">
      <div className="border-b border-slate-200 bg-slate-950 px-6 py-5 text-white dark:border-slate-800">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/60">Audit trail</p>
            <h3 className="mt-1 text-xl font-semibold">{title}</h3>
            <p className="mt-2 text-sm text-white/75">{description}</p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search actor, action, resource..."
                className="h-10 w-full rounded-xl border border-white/10 bg-white/10 pl-9 pr-3 text-sm text-white placeholder:text-white/45 outline-none transition focus:border-white/20 sm:w-64"
              />
            </label>

            <select
              value={String(selectedLimit)}
              onChange={(event) => {
                const nextLimit = Number.parseInt(event.target.value, 10);
                if (!Number.isNaN(nextLimit)) {
                  setSelectedLimit(nextLimit);
                }
              }}
              className="h-10 rounded-xl border border-white/10 bg-white/10 px-3 text-sm text-white outline-none transition focus:border-white/20"
            >
              <option value="4" className="text-slate-900">4 rows</option>
              <option value="8" className="text-slate-900">8 rows</option>
              <option value="20" className="text-slate-900">20 rows</option>
              <option value="50" className="text-slate-900">50 rows</option>
            </select>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setRefreshTick((current) => current + 1)}
              className="h-10 border-white/20 bg-white/10 text-white hover:bg-white/20"
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Refresh
            </Button>
          </div>
        </div>
      </div>

      <div className="space-y-3 p-6">
        {loading ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            Loading audit trail...
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-dashed border-red-200 bg-red-50 p-6 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
            {error}
          </div>
        ) : visibleEntries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            No audit entries matched your search.
          </div>
        ) : (
          visibleEntries.map((entry) => (
            <div key={entry.id} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{entry.action}</p>
                    <Badge variant={variantForAction(entry.action) as any}>{entry.actorRole}</Badge>
                    <Badge variant={variantForResource(entry.resourceType) as any}>{entry.resourceType}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{formatDate(entry.createdAt)}</p>
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="rounded-full border border-slate-200 px-3 py-1 dark:border-slate-700">
                    Resource {truncateHash(entry.resourceId, 8, 6)}
                  </span>
                  {entry.companyName ? (
                    <span className="rounded-full border border-slate-200 px-3 py-1 dark:border-slate-700">
                      {entry.companyName}
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                  <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Actor</span>
                  {entry.actorName ?? entry.actorEmail}
                </div>
                <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                  <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Resource</span>
                  {entry.resourceType} / {entry.resourceId}
                </div>
                <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                  <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Metadata</span>
                  <span className="block truncate">
                    {JSON.stringify(entry.metadata ?? {}).slice(0, 140) || "{}"}
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {footerTo ? (
        <div className="border-t border-slate-200 px-6 py-4 dark:border-slate-800">
          <Link
            to={footerTo}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-brand-blue hover:text-brand-blue dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            {footerLabel ?? "Open full audit trail"}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : null}
    </Card>
  );
}
