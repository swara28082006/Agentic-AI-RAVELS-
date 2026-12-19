import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  Activity,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  MinusCircle,
  PauseCircle,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  submitRehabLog,
  type RehabTimeline,
  type RehabTimelineRow,
  type SessionStatus,
} from "@/lib/rehabApi";

const STATUS_META: Record<
  SessionStatus,
  { label: string; className: string; icon: typeof CheckCircle2 }
> = {
  completed: {
    label: "Completed",
    className:
      "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    icon: CheckCircle2,
  },
  partial: {
    label: "Partial",
    className: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
    icon: SlidersHorizontal,
  },
  skipped: {
    label: "Skipped",
    className: "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30",
    icon: MinusCircle,
  },
  stopped_discomfort: {
    label: "Discomfort",
    className: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
    icon: AlertTriangle,
  },
  unlogged_gap: {
    label: "Unlogged",
    className:
      "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/25 border-dashed",
    icon: Clock,
  },
};

interface RecoveryTimelineCardProps {
  timeline: RehabTimeline;
  viewerRole?: "patient" | "clinician";
  onTimelineUpdated?: (next: RehabTimeline) => void;
  onStartPractice?: (exerciseKey?: string) => void;
}

export function RecoveryTimelineCard({
  timeline,
  viewerRole = "patient",
  onTimelineUpdated,
  onStartPractice,
}: RecoveryTimelineCardProps) {
  const [editingRow, setEditingRow] = useState<RehabTimelineRow | null>(null);
  const [status, setStatus] = useState<SessionStatus>("completed");
  const [completionPct, setCompletionPct] = useState(100);
  const [equipmentUsed, setEquipmentUsed] = useState("");
  const [equipmentModified, setEquipmentModified] = useState(false);
  const [modNote, setModNote] = useState("");
  const [skipReason, setSkipReason] = useState("Busy schedule");
  const [discomfortLevel, setDiscomfortLevel] = useState(5);
  const [discomfortLocation, setDiscomfortLocation] = useState("");
  const [discomfortNote, setDiscomfortNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const dates = Array.from(new Set(timeline.rows.map((r) => r.date))).sort();

  const openEditor = (row: RehabTimelineRow) => {
    setEditingRow(row);
    setStatus(row.status === "unlogged_gap" ? "completed" : row.status);
    setCompletionPct(row.completion_pct || (row.status === "unlogged_gap" ? 100 : 50));
    setEquipmentUsed(row.equipment_used || row.expected_equipment || "");
    setEquipmentModified(row.equipment_modified);
    setModNote(row.modification_note || "");
    setSkipReason(row.skip_reason || "Busy schedule");
    setDiscomfortLevel(row.discomfort_level ?? 5);
    setDiscomfortLocation(row.discomfort_location || "");
    setDiscomfortNote(row.discomfort_note || "");
    setError("");
  };

  const handleSave = async () => {
    if (!editingRow) return;
    setSaving(true);
    setError("");
    try {
      const result = await submitRehabLog({
        patient_id: timeline.patient_id,
        exercise_key: editingRow.exercise_key,
        exercise_name: editingRow.exercise_name,
        activity_type: editingRow.activity_type,
        scheduled_for: editingRow.date,
        status,
        completion_pct:
          status === "completed" ? 100 : status === "skipped" ? 0 : completionPct,
        equipment_used: equipmentUsed || undefined,
        equipment_modified: equipmentModified,
        modification_note: equipmentModified ? modNote || undefined : undefined,
        skip_reason: status === "skipped" ? skipReason : undefined,
        discomfort_level: status === "stopped_discomfort" ? discomfortLevel : undefined,
        discomfort_location:
          status === "stopped_discomfort" ? discomfortLocation || undefined : undefined,
        discomfort_note:
          status === "stopped_discomfort" ? discomfortNote || undefined : undefined,
        source:
          viewerRole === "clinician"
            ? "clinician_edit"
            : editingRow.date < timeline.date_to
            ? "backfill"
            : "manual",
        supersedes_log_id: editingRow.log_id || undefined,
      });
      onTimelineUpdated?.(result.timeline);
      setEditingRow(null);
    } catch (err: any) {
      setError(err?.message || "Failed to save log.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="border border-slate-200/80 dark:border-slate-800 shadow-sm">
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Activity className="w-5 h-5 text-emerald-600" />
              {viewerRole === "clinician"
                ? "Shared Home Recovery Picture (7 Days)"
                : "Your 7-Day Recovery Record"}
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-1">
              Distinguishes completed CV sessions, partial/modified practice, late backfills,
              intentional skips, discomfort stops, and unlogged gaps.
            </p>
          </div>
          {viewerRole === "patient" && onStartPractice && (
            <Button size="sm" className="rounded-xl gap-2" onClick={() => onStartPractice()}>
              <Camera className="w-4 h-4" />
              Start CV Session
            </Button>
          )}
        </div>

        {/* Summary Counters */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 mt-4">
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-3 py-2">
            <div className="text-[11px] text-emerald-700 dark:text-emerald-300">Completed</div>
            <div className="text-lg font-bold">{timeline.counts.completed}</div>
          </div>
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 px-3 py-2">
            <div className="text-[11px] text-amber-700 dark:text-amber-300">Partial / Mod</div>
            <div className="text-lg font-bold">{timeline.counts.partial}</div>
          </div>
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/20 px-3 py-2">
            <div className="text-[11px] text-rose-700 dark:text-rose-300">Discomfort</div>
            <div className="text-lg font-bold">{timeline.counts.stopped_discomfort}</div>
          </div>
          <div className="rounded-xl bg-indigo-500/10 border border-indigo-500/20 px-3 py-2">
            <div className="text-[11px] text-indigo-700 dark:text-indigo-300">Unlogged</div>
            <div className="text-lg font-bold">{timeline.counts.unlogged_gap}</div>
          </div>
          <div className="rounded-xl bg-cyan-500/10 border border-cyan-500/20 px-3 py-2">
            <div className="text-[11px] text-cyan-700 dark:text-cyan-300">CV Confirmed</div>
            <div className="text-lg font-bold">{timeline.counts.cv_confirmed}</div>
          </div>
          <div className="rounded-xl bg-slate-500/10 border border-slate-500/20 px-3 py-2">
            <div className="text-[11px] text-slate-600 dark:text-slate-300">Late Logs</div>
            <div className="text-lg font-bold">{timeline.counts.late_logs}</div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Discomfort Highlight Banner */}
        {timeline.discomfort_alerts.length > 0 && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm">
            <div className="flex items-center gap-2 font-semibold text-rose-700 dark:text-rose-300">
              <PauseCircle className="w-4 h-4" />
              Clinician Attention: Reminders Paused for Discomfort
            </div>
            <div className="mt-2 space-y-1 text-xs text-rose-800 dark:text-rose-200">
              {timeline.discomfort_alerts.map((alert, idx) => (
                <div key={alert.log_id || idx}>
                  <span className="font-semibold">{alert.exercise_name}</span> ({alert.scheduled_for})
                  — discomfort {alert.discomfort_level ?? "?"}/10
                  {alert.discomfort_location ? ` · ${alert.discomfort_location}` : ""}
                  {alert.discomfort_note ? `: "${alert.discomfort_note}"` : ""}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 7-Day Shared Matrix */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-muted-foreground">
                <th className="text-left py-2 pr-3 font-semibold">Prescribed Activity</th>
                {dates.map((d) => (
                  <th key={d} className="text-center py-2 px-1.5 font-medium">
                    {new Date(`${d}T00:00:00`).toLocaleDateString(undefined, {
                      weekday: "short",
                      day: "numeric",
                    })}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {timeline.plans.map((plan) => (
                <tr
                  key={plan.exercise_key}
                  className="border-b border-slate-100 dark:border-slate-800/60"
                >
                  <td className="py-3 pr-3 align-top">
                    <div className="font-semibold text-foreground">{plan.exercise_name}</div>
                    <div className="text-[11px] text-muted-foreground capitalize">
                      {plan.activity_type} ·{" "}
                      {plan.target_reps
                        ? `${plan.target_reps} reps`
                        : `${plan.target_duration_sec}s hold`}
                    </div>
                    {viewerRole === "patient" && onStartPractice && (
                      <button
                        type="button"
                        onClick={() => onStartPractice(plan.exercise_key)}
                        className="mt-1 text-[11px] font-medium text-emerald-600 hover:underline inline-flex items-center gap-1"
                      >
                        <Camera className="w-3 h-3" /> Practice
                      </button>
                    )}
                  </td>
                  {dates.map((d) => {
                    const row = timeline.rows.find(
                      (r) => r.exercise_key === plan.exercise_key && r.date === d
                    );
                    if (!row) return <td key={d} className="p-1" />;
                    const meta = STATUS_META[row.status];
                    const Icon = meta.icon;
                    return (
                      <td key={d} className="p-1 align-top text-center">
                        <button
                          type="button"
                          onClick={() => openEditor(row)}
                          className={`w-full rounded-lg border px-1.5 py-2 transition hover:scale-[1.02] text-left ${meta.className}`}
                          title="Click to inspect or update/backfill this day"
                        >
                          <div className="flex items-center justify-center gap-1 font-semibold">
                            <Icon className="w-3 h-3 shrink-0" />
                            <span className="truncate">{meta.label}</span>
                          </div>
                          {row.completion_pct > 0 && row.status !== "skipped" && (
                            <div className="text-[10px] text-center opacity-80 mt-0.5">
                              {row.completion_pct}%
                              {row.source === "cv_camera" ? " · CV" : ""}
                            </div>
                          )}
                          <div className="flex flex-wrap justify-center gap-1 mt-1">
                            {row.equipment_modified && (
                              <span className="rounded bg-black/10 px-1 text-[9px] font-medium">
                                Mod
                              </span>
                            )}
                            {row.is_late_log && (
                              <span className="rounded bg-black/10 px-1 text-[9px] font-medium">
                                +{row.logged_delay_days}d
                              </span>
                            )}
                          </div>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Inline Backfill / Reconciliation Editor */}
        {editingRow && (
          <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-900/70 p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-semibold text-sm">
                  {editingRow.exercise_name} — {editingRow.date}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  Update or backfill this day. The record preserves when you logged it vs. when it
                  happened.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {(["completed", "partial", "skipped", "stopped_discomfort"] as SessionStatus[]).map(
                (opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setStatus(opt);
                      if (opt === "completed") setCompletionPct(100);
                      if (opt === "partial" && completionPct >= 100) setCompletionPct(60);
                      if (opt === "skipped") setCompletionPct(0);
                    }}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition ${
                      status === opt
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background border-slate-300 dark:border-slate-700"
                    }`}
                  >
                    {STATUS_META[opt].label}
                  </button>
                )
              )}
            </div>

            {(status === "partial" || status === "stopped_discomfort") && (
              <div className="flex items-center gap-3 text-xs">
                <label className="font-medium">Completion %:</label>
                <input
                  type="range"
                  min={5}
                  max={95}
                  value={completionPct}
                  onChange={(e) => setCompletionPct(Number(e.target.value))}
                  className="flex-1"
                />
                <span className="font-semibold w-10 text-right">{completionPct}%</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Equipment used</label>
                <input
                  type="text"
                  value={equipmentUsed}
                  onChange={(e) => setEquipmentUsed(e.target.value)}
                  placeholder={editingRow.expected_equipment}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-background px-2.5 py-1.5"
                />
              </div>
              <label className="flex items-center gap-2 pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={equipmentModified}
                  onChange={(e) => setEquipmentModified(e.target.checked)}
                />
                <span>Used different / modified equipment</span>
              </label>
            </div>

            {equipmentModified && (
              <input
                type="text"
                value={modNote}
                onChange={(e) => setModNote(e.target.value)}
                placeholder="e.g., Used chair support or towel instead of resistance band"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-background px-2.5 py-1.5 text-xs"
              />
            )}

            {status === "skipped" && (
              <input
                type="text"
                value={skipReason}
                onChange={(e) => setSkipReason(e.target.value)}
                placeholder="Reason skipped (e.g., traveling, tired, short on time)"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-background px-2.5 py-1.5 text-xs"
              />
            )}

            {status === "stopped_discomfort" && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <div>
                  <label className="block font-medium mb-1">Discomfort (0–10)</label>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={discomfortLevel}
                    onChange={(e) => setDiscomfortLevel(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-background px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Location</label>
                  <input
                    type="text"
                    value={discomfortLocation}
                    onChange={(e) => setDiscomfortLocation(e.target.value)}
                    placeholder="e.g., Right knee"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-background px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Brief note</label>
                  <input
                    type="text"
                    value={discomfortNote}
                    onChange={(e) => setDiscomfortNote(e.target.value)}
                    placeholder="What happened?"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-background px-2.5 py-1.5"
                  />
                </div>
              </div>
            )}

            {error && <div className="text-xs text-rose-600">{error}</div>}

            <div className="flex items-center justify-between pt-1">
              <Badge variant="outline" className="text-[11px]">
                {editingRow.date < timeline.date_to ? "Will record as Late Backfill" : "Today's Log"}
              </Badge>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setEditingRow(null)}>
                  Cancel
                </Button>
                <Button size="sm" onClick={handleSave} disabled={saving}>
                  {saving ? "Saving..." : "Save to Shared Record"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
