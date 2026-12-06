import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Activity, MailCheck, AlertTriangle, Loader2 } from "lucide-react";
import { AdminShell } from "@/components/hr-automation/AdminShell";
import { listActivityAndEmailLogs } from "@/lib/hr-automation.functions";

export const Route = createFileRoute("/admin/activity")({
  component: AdminActivityPage,
});

function AdminActivityPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["admin-hr-activity"],
    queryFn: () => listActivityAndEmailLogs(),
  });

  const activities = data?.activities ?? [];
  const emails = data?.emails ?? [];

  return (
    <AdminShell
      title="Audit & Activity Log"
      subtitle="Full operational trail of status changes, offer letters, certificates, and SMTP delivery"
    >
      {isLoading ? (
        <div className="flex items-center gap-2 py-8 text-xs text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading audit trail...
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
              <Activity className="h-4 w-4 text-primary" />
              Operational Activity ({activities.length})
            </h2>
            <div className="mt-4 max-h-[540px] space-y-2.5 overflow-y-auto">
              {activities.map((item: any) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-border bg-muted/60 p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                      {item.action_type}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {new Date(item.created_at).toLocaleString("en-IN")}
                    </span>
                  </div>
                  <p className="mt-1.5 font-medium text-foreground">{item.summary}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Actor: {item.actor_email || "System"}
                  </p>
                </div>
              ))}
              {activities.length === 0 && (
                <p className="py-6 text-center text-xs text-muted-foreground">No activity recorded yet.</p>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
              <MailCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-300" />
              SMTP Delivery Trail ({emails.length})
            </h2>
            <div className="mt-4 max-h-[540px] space-y-2.5 overflow-y-auto">
              {emails.map((log: any) => (
                <div
                  key={log.id}
                  className="rounded-lg border border-border bg-muted/60 p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        log.status === "sent"
                          ? "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200"
                          : "bg-destructive/15 text-destructive"
                      }`}
                    >
                      {log.status === "failed" && <AlertTriangle className="h-3 w-3" />}
                      {log.status} ({log.provider})
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {new Date(log.created_at).toLocaleString("en-IN")}
                    </span>
                  </div>
                  <p className="mt-1.5 font-semibold text-foreground">{log.subject}</p>
                  <p className="text-[11px] text-muted-foreground">
                    To: {log.recipient_email} • Attempts: {log.attempts}
                  </p>
                  {log.error_message && (
                    <p className="mt-1 rounded bg-destructive/10 px-2 py-1 text-[11px] text-destructive">
                      {log.error_message}
                    </p>
                  )}
                </div>
              ))}
              {emails.length === 0 && (
                <p className="py-6 text-center text-xs text-muted-foreground">No emails dispatched yet.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
