import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  BellOff,
  BellRing,
  BookOpen,
  Camera,
  Database,
  Loader2,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { RecoveryTimelineCard } from "@/components/rehab/RecoveryTimelineCard";
import { AsanaVisualGuide } from "@/components/rehab/AsanaVisualGuide";
import { ClinicalCarePlanCard } from "@/components/rehab/ClinicalCarePlanCard";
import { STARTER_ACTIVITIES } from "@/lib/poseDetection";
import {
  createRehabPlan,
  fetchRehabGuidance,
  fetchRehabTimeline,
  resetRehabDemo,
  type ActivityType,
  type RehabGuidanceResponse,
  type RehabTimeline,
} from "@/lib/rehabApi";

export default function RehabHub() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const patientId = user?.id || "demo-patient";

  const [timeline, setTimeline] = useState<RehabTimeline | null>(null);
  const [viewerRole, setViewerRole] = useState<"patient" | "clinician">("patient");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [resetting, setResetting] = useState(false);

  // Clinician plan creator
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<ActivityType>("asana");
  const [newDuration, setNewDuration] = useState(30);
  const [newReps, setNewReps] = useState("");
  const [newEquipment, setNewEquipment] = useState("Yoga mat");
  const [creatingPlan, setCreatingPlan] = useState(false);

  // Hub Olostep guidance panel
  const [guidanceActivity, setGuidanceActivity] = useState("Vrikshasana (Tree Pose)");
  const [guidanceType, setGuidanceType] = useState<"form" | "equipment" | "discomfort_safety">(
    "form"
  );
  const [guidance, setGuidance] = useState<RehabGuidanceResponse | null>(null);
  const [guidanceLoading, setGuidanceLoading] = useState(false);
  const [guidanceError, setGuidanceError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchRehabTimeline(patientId, 7)
      .then((data) => {
        if (active) setTimeline(data);
      })
      .catch((err) => {
        if (active) setError(err?.message || "Could not load home recovery data.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [patientId]);

  const handleReset = async () => {
    setResetting(true);
    try {
      const next = await resetRehabDemo(patientId);
      setTimeline(next);
    } finally {
      setResetting(false);
    }
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreatingPlan(true);
    setError("");
    try {
      const key = newName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, "");
      await createRehabPlan({
        patient_id: patientId,
        exercise_key: key || `custom_${Date.now()}`,
        exercise_name: newName.trim(),
        activity_type: newType,
        target_duration_sec: newDuration,
        target_reps: newType === "exercise" && newReps ? Number(newReps) : null,
        expected_equipment: newEquipment.trim() || "Yoga mat",
        frequency_per_week: 5,
      });
      const updated = await fetchRehabTimeline(patientId, 7);
      setTimeline(updated);
      setNewName("");
      setNewReps("");
    } catch (err: any) {
      setError(err?.message || "Could not add prescribed activity.");
    } finally {
      setCreatingPlan(false);
    }
  };

  const handleAskOlostep = async () => {
    setGuidanceLoading(true);
    setGuidanceError("");
    try {
      const selectedPlan = timeline?.plans.find((p) => p.exercise_name === guidanceActivity);
      const res = await fetchRehabGuidance({
        activity: guidanceActivity,
        query_type: guidanceType,
        equipment: selectedPlan?.expected_equipment,
      });
      setGuidance(res);
    } catch (err: any) {
      setGuidanceError(err?.message || "Olostep guidance failed.");
    } finally {
      setGuidanceLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <Sparkles className="w-3.5 h-3.5" />
              Dedicated Recovery Agent · Camera CV + Gap Reconciliation
            </div>
            {timeline?.storage_mode && (
              <Badge variant="outline" className="text-[11px] gap-1">
                <Database className="w-3 h-3" />
                {timeline.storage_mode === "supabase" ? "Supabase Live" : "Local Memory"}
              </Badge>
            )}
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Home Recovery Hub</h1>
          <p className="text-sm text-muted-foreground max-w-2xl mt-1">
            Confirm yoga, asanas, and meditation privately on-device with Camera CV, log partial or
            late sessions accurately, and keep patient and clinician in sync.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 p-1 bg-muted/40 text-xs">
            <button
              type="button"
              onClick={() => setViewerRole("patient")}
              className={`px-3 py-1.5 rounded-lg font-medium transition ${
                viewerRole === "patient" ? "bg-background shadow-sm" : "text-muted-foreground"
              }`}
            >
              Patient View
            </button>
            <button
              type="button"
              onClick={() => setViewerRole("clinician")}
              className={`px-3 py-1.5 rounded-lg font-medium transition ${
                viewerRole === "clinician" ? "bg-background shadow-sm" : "text-muted-foreground"
              }`}
            >
              Clinician View
            </button>
          </div>
          <Button
            className="rounded-xl gap-2"
            onClick={() => navigate("/rehab/practice")}
          >
            <Camera className="w-4 h-4" /> Start CV Session
          </Button>
          <Button
            variant="outline"
            className="rounded-xl gap-2"
            onClick={handleReset}
            disabled={resetting}
          >
            <RotateCcw className="w-4 h-4" /> Reset Demo
          </Button>
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-16 text-muted-foreground gap-2">
          <Loader2 className="w-5 h-5 animate-spin" /> Loading shared recovery record...
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {timeline && (
        <>
          {/* Doctor's Integrated Care Plan: Diagnosis + Reports + Meds + Ordered Therapy Sequence */}
          <ClinicalCarePlanCard
            patientId={patientId}
            viewerRole={viewerRole}
            onStartSequence={() => navigate("/rehab/practice?mode=sequence")}
          />

          {/* Visual Asana & Exercise Pose Library */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">
                Visual Asana, Surya Namaskar &amp; Pranayama Library ({STARTER_ACTIVITIES.length})
              </h2>
              <span className="text-xs text-muted-foreground">
                Follow the posture guide before starting camera practice
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {STARTER_ACTIVITIES.map((act) => (
                <div key={act.key} className="flex flex-col gap-2">
                  <AsanaVisualGuide activityKey={act.key} compact />
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl gap-1.5"
                    onClick={() => navigate(`/rehab/practice?activity=${act.key}`)}
                  >
                    <Camera className="w-3.5 h-3.5" /> Practice {act.type}
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <RecoveryTimelineCard
            timeline={timeline}
            viewerRole={viewerRole}
            onTimelineUpdated={setTimeline}
            onStartPractice={(key) =>
              navigate(key ? `/rehab/practice?activity=${key}` : "/rehab/practice")
            }
          />

          {/* Smart Gap-Aware Reminder Decisions */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-indigo-600" />
                RehabRecoveryAgent — Smart Reminder Decisions
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Instead of nagging every gap equally, the agent inspects the reason behind each gap
                before deciding whether to remind, pause, or escalate to the clinician.
              </p>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {timeline.reminder_decisions.map((d) => (
                <div
                  key={d.exercise_key}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex items-start gap-3"
                >
                  {d.send_reminder ? (
                    <BellRing className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                  ) : (
                    <BellOff className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
                  )}
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm">{d.exercise_name}</span>
                      <Badge variant="outline" className="text-[10px]">
                        {d.action.replace(/_/g, " ")}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{d.reason}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Clinician Plan Prescriber */}
            {viewerRole === "clinician" && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Plus className="w-4 h-4 text-emerald-600" />
                    Assign New Home Activity
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Adds a prescribed yoga asana, exercise, or meditation directly to the shared
                    7-day recovery plan.
                  </p>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleCreatePlan} className="space-y-3 text-xs">
                    <div>
                      <label className="block font-medium mb-1">Activity name</label>
                      <input
                        type="text"
                        required
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="e.g., Balasana (Child's Pose)"
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-background px-2.5 py-2"
                      />
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      <div>
                        <label className="block font-medium mb-1">Type</label>
                        <select
                          value={newType}
                          onChange={(e) => setNewType(e.target.value as ActivityType)}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-background px-2 py-2"
                        >
                          <option value="asana">Asana</option>
                          <option value="exercise">Exercise</option>
                          <option value="meditation">Meditation</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-medium mb-1">Target sec</label>
                        <input
                          type="number"
                          min={10}
                          max={600}
                          value={newDuration}
                          onChange={(e) => setNewDuration(Number(e.target.value))}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-background px-2 py-2"
                        />
                      </div>
                      {newType === "exercise" && (
                        <div>
                          <label className="block font-medium mb-1">Target reps</label>
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={newReps}
                            onChange={(e) => setNewReps(e.target.value)}
                            placeholder="10"
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-background px-2 py-2"
                          />
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Expected equipment</label>
                      <input
                        type="text"
                        value={newEquipment}
                        onChange={(e) => setNewEquipment(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-background px-2.5 py-2"
                      />
                    </div>
                    <Button type="submit" size="sm" disabled={creatingPlan} className="gap-2">
                      <Plus className="w-4 h-4" />
                      {creatingPlan ? "Adding..." : "Add to Shared Plan"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            )}

            {/* Privacy-Safe Olostep Guidance Panel */}
            <Card className={viewerRole === "clinician" ? "" : "lg:col-span-2"}>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-cyan-600" />
                  Olostep Safe Form, Equipment &amp; Precaution Lookup
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  Queries public health sources only — no patient IDs, records, or camera frames are
                  ever sent.
                </p>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex flex-wrap gap-2">
                  <select
                    value={guidanceActivity}
                    onChange={(e) => setGuidanceActivity(e.target.value)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-background px-2.5 py-2 min-w-[200px]"
                  >
                    {timeline.plans.map((p) => (
                      <option key={p.exercise_key} value={p.exercise_name}>
                        {p.exercise_name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={guidanceType}
                    onChange={(e) =>
                      setGuidanceType(
                        e.target.value as "form" | "equipment" | "discomfort_safety"
                      )
                    }
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-background px-2.5 py-2"
                  >
                    <option value="form">Safe Form &amp; Beginner Cues</option>
                    <option value="equipment">Home Equipment Substitutes</option>
                    <option value="discomfort_safety">When to Stop (Discomfort Safety)</option>
                  </select>
                  <Button size="sm" onClick={handleAskOlostep} disabled={guidanceLoading}>
                    {guidanceLoading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> Searching...
                      </>
                    ) : (
                      "Ask Olostep"
                    )}
                  </Button>
                </div>

                {guidanceError && (
                  <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-2.5 text-amber-700 dark:text-amber-300">
                    {guidanceError}
                  </div>
                )}

                {guidance && (
                  <div className="rounded-xl bg-slate-100 dark:bg-slate-900 p-3.5 space-y-2">
                    <div className="whitespace-pre-wrap leading-relaxed">{guidance.answer}</div>
                    {guidance.sources.length > 0 && (
                      <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
                        <div className="font-semibold">Sources:</div>
                        {guidance.sources.map((url) => (
                          <a
                            key={url}
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="block text-cyan-600 hover:underline truncate"
                          >
                            {url}
                          </a>
                        ))}
                      </div>
                    )}
                    <div className="text-[10px] text-muted-foreground pt-1">
                      {guidance.disclaimer}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
