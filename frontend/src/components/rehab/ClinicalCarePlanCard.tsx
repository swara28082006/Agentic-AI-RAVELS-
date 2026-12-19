import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  ArrowDown,
  ArrowUp,
  ClipboardList,
  FileText,
  Pill,
  Play,
  Plus,
  Stethoscope,
  Trash2,
} from "lucide-react";
import { STARTER_ACTIVITIES } from "@/lib/poseDetection";

export interface PrescribedSequenceStep {
  activityKey: string;
  durationSec: number;
  reps?: number;
}

export interface ClinicalCarePlan {
  condition: string;
  reportSummary: string;
  doctorName: string;
  medications: Array<{ name: string; dosage: string; timing: string }>;
  sequence: PrescribedSequenceStep[];
}

const DEFAULT_CARE_PLAN: ClinicalCarePlan = {
  condition: "Lower Back Stiffness & Postural Fatigue",
  reportSummary: "Lumbar X-ray normal; mild paraspinal tightness noted. Focus on gentle mobility, core posture, and breath-led recovery.",
  doctorName: "Dr. Attending Physician",
  medications: [
    { name: "Vitamin D3", dosage: "60,000 IU", timing: "Once weekly after meal" },
    { name: "Magnesium Glycinate", dosage: "200 mg", timing: "Night, after dinner" },
  ],
  sequence: [
    { activityKey: "tadasana", durationSec: 30 },
    { activityKey: "surya_namaskar", durationSec: 90 },
    { activityKey: "vrikshasana", durationSec: 25 },
    { activityKey: "bhujangasana", durationSec: 25 },
    { activityKey: "balasana", durationSec: 30 },
    { activityKey: "anulom_vilom", durationSec: 60 },
  ],
};

export function loadCarePlan(patientId: string): ClinicalCarePlan {
  try {
    const raw = localStorage.getItem(`rehab_care_plan_${patientId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.sequence) && parsed.sequence.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to default
  }
  return DEFAULT_CARE_PLAN;
}

export function saveCarePlan(patientId: string, plan: ClinicalCarePlan) {
  try {
    localStorage.setItem(`rehab_care_plan_${patientId}`, JSON.stringify(plan));
  } catch {
    // Ignore storage quota errors
  }
}

interface ClinicalCarePlanCardProps {
  patientId: string;
  viewerRole: "patient" | "clinician";
  onStartSequence: (sequence: PrescribedSequenceStep[]) => void;
}

export function ClinicalCarePlanCard({
  patientId,
  viewerRole,
  onStartSequence,
}: ClinicalCarePlanCardProps) {
  const [plan, setPlan] = useState<ClinicalCarePlan>(() => loadCarePlan(patientId));
  const [addKey, setAddKey] = useState("box_breathing");
  const [newMedName, setNewMedName] = useState("");
  const [newMedDose, setNewMedDose] = useState("");
  const [newMedTiming, setNewMedTiming] = useState("");

  useEffect(() => {
    setPlan(loadCarePlan(patientId));
  }, [patientId]);

  const updatePlan = (next: ClinicalCarePlan) => {
    setPlan(next);
    saveCarePlan(patientId, next);
  };

  const moveStep = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= plan.sequence.length) return;
    const nextSeq = [...plan.sequence];
    [nextSeq[index], nextSeq[target]] = [nextSeq[target], nextSeq[index]];
    updatePlan({ ...plan, sequence: nextSeq });
  };

  const removeStep = (index: number) => {
    if (plan.sequence.length <= 1) return;
    updatePlan({
      ...plan,
      sequence: plan.sequence.filter((_, i) => i !== index),
    });
  };

  const updateStepDuration = (index: number, seconds: number) => {
    const nextSeq = plan.sequence.map((step, i) =>
      i === index ? { ...step, durationSec: Math.max(10, Math.min(600, seconds)) } : step
    );
    updatePlan({ ...plan, sequence: nextSeq });
  };

  const addStep = () => {
    const meta = STARTER_ACTIVITIES.find((a) => a.key === addKey);
    if (!meta) return;
    updatePlan({
      ...plan,
      sequence: [
        ...plan.sequence,
        {
          activityKey: meta.key,
          durationSec: meta.targetDurationSec,
          reps: meta.targetReps,
        },
      ],
    });
  };

  const addMed = () => {
    if (!newMedName.trim()) return;
    updatePlan({
      ...plan,
      medications: [
        ...plan.medications,
        {
          name: newMedName.trim(),
          dosage: newMedDose.trim() || "As directed",
          timing: newMedTiming.trim() || "Daily",
        },
      ],
    });
    setNewMedName("");
    setNewMedDose("");
    setNewMedTiming("");
  };

  const totalSec = plan.sequence.reduce((sum, s) => sum + s.durationSec, 0);

  return (
    <Card className="border-emerald-500/30 shadow-sm">
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Stethoscope className="w-5 h-5 text-emerald-600" />
              Doctor&apos;s Integrated Care Plan &amp; Therapy Sequence
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-1">
              Links your diagnosis, diagnostic report summary, prescribed medicines, and ordered
              physical therapy flow — customized per patient.
            </p>
          </div>
          <Button
            className="rounded-xl gap-2 bg-emerald-600 hover:bg-emerald-700"
            onClick={() => onStartSequence(plan.sequence)}
          >
            <Play className="w-4 h-4" />
            Start Prescribed Sequence ({Math.ceil(totalSec / 60)} min)
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Top Row: Condition, Report, Medications */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <ClipboardList className="w-4 h-4 text-rose-500" /> Condition / Diagnosis
            </div>
            {viewerRole === "clinician" ? (
              <input
                type="text"
                value={plan.condition}
                onChange={(e) => updatePlan({ ...plan, condition: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-background px-2.5 py-1.5 text-xs"
              />
            ) : (
              <p className="text-sm font-medium">{plan.condition}</p>
            )}
            <div className="text-[11px] text-muted-foreground">Prescribed by {plan.doctorName}</div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <FileText className="w-4 h-4 text-indigo-500" /> Report &amp; Clinical Notes
            </div>
            {viewerRole === "clinician" ? (
              <textarea
                rows={3}
                value={plan.reportSummary}
                onChange={(e) => updatePlan({ ...plan, reportSummary: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-background px-2.5 py-1.5 text-xs"
              />
            ) : (
              <p className="text-muted-foreground leading-relaxed">{plan.reportSummary}</p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <Pill className="w-4 h-4 text-cyan-600" /> Prescribed Medicines
            </div>
            <ul className="space-y-1.5">
              {plan.medications.map((m, i) => (
                <li key={`${m.name}-${i}`} className="flex items-center justify-between gap-2">
                  <div>
                    <span className="font-medium">{m.name}</span>{" "}
                    <span className="text-muted-foreground">({m.dosage})</span>
                    <div className="text-[10px] text-muted-foreground">{m.timing}</div>
                  </div>
                  {viewerRole === "clinician" && (
                    <button
                      type="button"
                      onClick={() =>
                        updatePlan({
                          ...plan,
                          medications: plan.medications.filter((_, idx) => idx !== i),
                        })
                      }
                      className="text-muted-foreground hover:text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {viewerRole === "clinician" && (
              <div className="pt-1 flex flex-wrap gap-1.5">
                <input
                  type="text"
                  placeholder="Med name"
                  value={newMedName}
                  onChange={(e) => setNewMedName(e.target.value)}
                  className="flex-1 min-w-[90px] rounded border border-slate-300 dark:border-slate-700 bg-background px-2 py-1"
                />
                <input
                  type="text"
                  placeholder="Dose"
                  value={newMedDose}
                  onChange={(e) => setNewMedDose(e.target.value)}
                  className="w-20 rounded border border-slate-300 dark:border-slate-700 bg-background px-2 py-1"
                />
                <input
                  type="text"
                  placeholder="Timing"
                  value={newMedTiming}
                  onChange={(e) => setNewMedTiming(e.target.value)}
                  className="w-24 rounded border border-slate-300 dark:border-slate-700 bg-background px-2 py-1"
                />
                <Button size="sm" variant="outline" className="h-7 px-2" onClick={addMed}>
                  <Plus className="w-3.5 h-3.5" />
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Ordered Physical Therapy Sequence */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">
              Ordered Physical Therapy &amp; Pranayama Flow ({plan.sequence.length} steps ·{" "}
              {Math.floor(totalSec / 60)}m {totalSec % 60}s)
            </h3>
            <span className="text-[11px] text-muted-foreground">
              Each step runs automatically one after another in Camera CV mode
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {plan.sequence.map((step, idx) => {
              const meta = STARTER_ACTIVITIES.find((a) => a.key === step.activityKey);
              return (
                <div
                  key={`${step.activityKey}-${idx}`}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold truncate">
                        {meta?.name || step.activityKey}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-muted-foreground">
                        <Badge variant="outline" className="text-[9px] capitalize px-1.5 py-0">
                          {meta?.type || "asana"}
                        </Badge>
                        {viewerRole === "clinician" ? (
                          <label className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              min={10}
                              max={600}
                              value={step.durationSec}
                              onChange={(e) =>
                                updateStepDuration(idx, Number(e.target.value))
                              }
                              className="w-14 rounded border border-slate-300 dark:border-slate-700 bg-background px-1 py-0.5 text-[11px]"
                            />
                            s
                          </label>
                        ) : (
                          <span>{step.durationSec}s</span>
                        )}
                      </div>
                    </div>
                  </div>
                  {viewerRole === "clinician" && (
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveStep(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-30"
                        title="Move earlier"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveStep(idx, 1)}
                        disabled={idx === plan.sequence.length - 1}
                        className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-30"
                        title="Move later"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeStep(idx)}
                        disabled={plan.sequence.length <= 1}
                        className="p-1 text-muted-foreground hover:text-rose-500 disabled:opacity-30"
                        title="Remove step"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {viewerRole === "clinician" && (
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              <select
                value={addKey}
                onChange={(e) => setAddKey(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-background px-2.5 py-1.5"
              >
                {STARTER_ACTIVITIES.map((a) => (
                  <option key={a.key} value={a.key}>
                    {a.name} ({a.type})
                  </option>
                ))}
              </select>
              <Button size="sm" variant="outline" className="gap-1.5" onClick={addStep}>
                <Plus className="w-3.5 h-3.5" /> Add Step to Sequence
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
