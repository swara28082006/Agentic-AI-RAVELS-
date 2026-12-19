import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  BellOff,
  BellRing,
  Camera,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { RecoveryTimelineCard } from "@/components/rehab/RecoveryTimelineCard";
import {
  fetchRehabTimeline,
  resetRehabDemo,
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            Dedicated Recovery Agent · Camera CV + Gap Reconciliation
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
        </>
      )}
    </div>
  );
}
