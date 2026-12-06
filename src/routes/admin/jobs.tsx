import React, { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, ToggleLeft, ToggleRight, Loader2 } from "lucide-react";
import { AdminShell } from "@/components/hr-automation/AdminShell";
import { listVacancies, toggleVacancyStatus, upsertVacancy } from "@/lib/hr-automation.functions";
import type { VacancyTrack } from "@/lib/hr-automation.schema";

export const Route = createFileRoute("/admin/jobs")({
  component: AdminJobsPage,
});

function AdminJobsPage() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [title, setTitle] = useState("");
  const [track, setTrack] = useState<VacancyTrack>("job");
  const [department, setDepartment] = useState("Engineering");
  const [location, setLocation] = useState("Kanpur");
  const [employmentType, setEmploymentType] = useState("Full-time");
  const [stipendOrCtc, setStipendOrCtc] = useState("");
  const [duration, setDuration] = useState("");
  const [description, setDescription] = useState("");

  const { data: vacancies = [], isLoading, error } = useQuery({
    queryKey: ["admin-vacancies"],
    queryFn: () => listVacancies(),
  });
  const authorizationDenied = error instanceof Error && error.message.includes("HR_ADMIN_REQUIRED");
  const authorizationCheckUnavailable = error instanceof Error && error.message.includes("HR_AUTH_CHECK_UNAVAILABLE");
  const authenticationRequired = error instanceof Error && error.message.includes("HR_AUTHENTICATION_REQUIRED");

  const saveMutation = useMutation({
    mutationFn: () =>
      upsertVacancy({
        data: {
          id: editingId,
          title,
          track,
          department,
          location,
          employmentType,
          stipendOrCtc,
          duration,
          description,
          requirements: "",
          isActive: true,
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-vacancies"] });
      setShowForm(false);
      setEditingId(undefined);
      setTitle("");
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (vars: { id: string; isActive: boolean }) => toggleVacancyStatus({ data: vars }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-vacancies"] }),
  });

  const openEdit = (v: any) => {
    setEditingId(v.id);
    setTitle(v.title);
    setTrack(v.track);
    setDepartment(v.department);
    setLocation(v.location);
    setEmploymentType(v.employment_type);
    setStipendOrCtc(v.stipend_or_ctc ?? "");
    setDuration(v.duration ?? "");
    setDescription(v.description ?? "");
    setShowForm(true);
  };

  return (
    <AdminShell
      title="Vacancy Management"
      subtitle="Manage open roles & internships; active vacancies reflect live on /careers"
      actions={!isLoading && !error && (
        <button
          onClick={() => {
            setEditingId(undefined);
            setTitle("");
            setShowForm(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="h-3.5 w-3.5" />
          New Vacancy
        </button>
      )}
    >
      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-destructive/25 bg-destructive/10 p-4 text-xs text-destructive">
          {authorizationDenied
            ? "HR vacancy access is not enabled for this account. Ask an authorized Admin to configure HR recruitment access, then reload. Vacancy data and editing are hidden until access is confirmed."
            : authorizationCheckUnavailable
              ? "Recruitment access could not be verified. Ask Admin to confirm the HR automation authorization migration and database connection in this environment. Vacancy data and editing remain hidden until the server confirms access."
              : authenticationRequired
                ? "Sign in with an organization account to open HR recruitment. Vacancy data and editing are hidden until the server verifies your session."
            : (error as Error).message}
        </div>
      )}

      {!isLoading && !error && showForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="mb-6 rounded-xl border border-border bg-card p-5 shadow-sm"
        >
          <h2 className="text-sm font-bold text-foreground">
            {editingId ? "Edit Vacancy" : "Create Vacancy"}
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div>
              <label className="text-xs font-medium text-foreground">Role Title *</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Hardware Engineer"
                className="mt-1 w-full rounded-lg border border-input px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-foreground">Track</label>
              <select
                value={track}
                onChange={(e) => setTrack(e.target.value as VacancyTrack)}
                className="mt-1 w-full rounded-lg border border-input px-3 py-2 text-xs"
              >
                <option value="job">Job Opening</option>
                <option value="internship">Internship</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-foreground">Department</label>
              <input
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="mt-1 w-full rounded-lg border border-input px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-foreground">Location</label>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="mt-1 w-full rounded-lg border border-input px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-foreground">Stipend / CTC</label>
              <input
                value={stipendOrCtc}
                onChange={(e) => setStipendOrCtc(e.target.value)}
                placeholder="e.g. ₹15,000/mo"
                className="mt-1 w-full rounded-lg border border-input px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-foreground">Duration</label>
              <input
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="e.g. 6 Months"
                className="mt-1 w-full rounded-lg border border-input px-3 py-2 text-xs"
              />
            </div>
          </div>
          <div className="mt-3">
            <label className="text-xs font-medium text-foreground">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-input px-3 py-2 text-xs"
            />
          </div>
          <div className="mt-4 flex gap-2">
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
            >
              {saveMutation.isPending ? "Saving..." : "Save Vacancy"}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-input px-4 py-2 text-xs font-medium text-foreground"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {error ? null : isLoading ? (
        <div className="flex items-center gap-2 py-8 text-xs text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading vacancies...
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Track</th>
                <th className="px-4 py-3 font-semibold">Department</th>
                <th className="px-4 py-3 font-semibold">Location</th>
                <th className="px-4 py-3 font-semibold">Availability</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {vacancies.map((v: any) => (
                <tr key={v.id} className="hover:bg-muted">
                  <td className="px-4 py-3 font-semibold text-foreground">{v.title}</td>
                  <td className="px-4 py-3 capitalize">{v.track}</td>
                  <td className="px-4 py-3">{v.department}</td>
                  <td className="px-4 py-3">{v.location}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleMutation.mutate({ id: v.id, isActive: !v.is_active })}
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        v.is_active
                          ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {v.is_active ? (
                        <ToggleRight className="h-4 w-4 text-emerald-700 dark:text-emerald-300" />
                      ) : (
                        <ToggleLeft className="h-4 w-4 text-muted-foreground" />
                      )}
                      {v.is_active ? "Open" : "Closed"}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => openEdit(v)}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
              {vacancies.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                    No vacancies created yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
