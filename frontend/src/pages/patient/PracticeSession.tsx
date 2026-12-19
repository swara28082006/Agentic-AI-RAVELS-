import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Camera,
  CameraOff,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  STARTER_ACTIVITIES,
  SURYA_NAMASKAR_STEPS,
  drawPoseSkeleton,
  evaluateActivityFrame,
  loadPoseLandmarker,
  type ActivityConfig,
} from "@/lib/poseDetection";
import {
  COACH_LANGUAGES,
  VoiceCoach,
  buildSpokenCue,
  getCoachText,
  type CoachLanguage,
} from "@/lib/voiceCoach";
import { AsanaVisualGuide } from "@/components/rehab/AsanaVisualGuide";
import { loadCarePlan, type PrescribedSequenceStep } from "@/components/rehab/ClinicalCarePlanCard";
import {
  fetchRehabGuidance,
  submitRehabLog,
  type RehabGuidanceResponse,
  type SessionStatus,
} from "@/lib/rehabApi";
import type { NormalizedLandmark } from "@mediapipe/tasks-vision";

export default function PracticeSession() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const patientId = user?.id || "demo-patient";

  const isSequenceMode = searchParams.get("mode") === "sequence";
  const [sequence] = useState<PrescribedSequenceStep[]>(() =>
    isSequenceMode ? loadCarePlan(patientId).sequence : []
  );
  const [sequenceIndex, setSequenceIndex] = useState(0);
  const [transitionSec, setTransitionSec] = useState<number | null>(null);
  const [suryaStepIdx, setSuryaStepIdx] = useState(0);

  const initialKey = searchParams.get("activity") || STARTER_ACTIVITIES[0].key;
  const [selectedActivity, setSelectedActivity] = useState<ActivityConfig>(() => {
    if (isSequenceMode && sequence.length > 0) {
      const first = sequence[0];
      const base =
        STARTER_ACTIVITIES.find((a) => a.key === first.activityKey) || STARTER_ACTIVITIES[0];
      return { ...base, targetDurationSec: first.durationSec };
    }
    return STARTER_ACTIVITIES.find((a) => a.key === initialKey) || STARTER_ACTIVITIES[0];
  });

  const [modifiedMode, setModifiedMode] = useState(false);
  const [equipmentUsed, setEquipmentUsed] = useState(selectedActivity.defaultEquipment);
  const [modNote, setModNote] = useState("");

  const [cameraActive, setCameraActive] = useState(false);
  const [loadingModel, setLoadingModel] = useState(false);
  const [cameraError, setCameraError] = useState("");

  const [feedback, setFeedback] = useState("Click Start Camera to begin privacy-first tracking.");
  const [matched, setMatched] = useState(false);
  const [postureOk, setPostureOk] = useState(false);
  const [postureScore, setPostureScore] = useState(0);
  const [formScore, setFormScore] = useState(0);
  const [confidence, setConfidence] = useState(0);
  const [holdSec, setHoldSec] = useState(0);
  const [reps, setReps] = useState(0);
  const [sessionComplete, setSessionComplete] = useState(false);

  // Early-stop modal state
  const [showStopPrompt, setShowStopPrompt] = useState(false);
  const [stopReason, setStopReason] = useState<SessionStatus>("partial");
  const [discomfortLevel, setDiscomfortLevel] = useState(5);
  const [discomfortLocation, setDiscomfortLocation] = useState("");
  const [discomfortNote, setDiscomfortNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voiceLang, setVoiceLang] = useState<CoachLanguage>("en");
  const [voiceHint, setVoiceHint] = useState("");

  // Olostep guidance state
  const [guidance, setGuidance] = useState<RehabGuidanceResponse | null>(null);
  const [loadingGuidance, setLoadingGuidance] = useState(false);
  const [guidanceError, setGuidanceError] = useState("");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);
  const prevLandmarksRef = useRef<NormalizedLandmark[] | null>(null);
  const repPhaseRef = useRef<"up" | "down">("down");
  const holdAccumRef = useRef<number>(0);
  const matchedStreakRef = useRef<number>(0);
  const scoreSamplesRef = useRef<number[]>([]);
  const confSamplesRef = useRef<number[]>([]);
  const voiceCoachRef = useRef<VoiceCoach>(new VoiceCoach());
  const announcedCompleteRef = useRef(false);
  const activeActivityRef = useRef<ActivityConfig>(selectedActivity);
  const lastSuryaStepRef = useRef<number>(-1);
  const transitionTimerRef = useRef<number | null>(null);
  const sequenceIndexRef = useRef(sequenceIndex);
  const voiceLangRef = useRef<CoachLanguage>(voiceLang);

  useEffect(() => {
    voiceLangRef.current = voiceLang;
  }, [voiceLang]);

  useEffect(() => {
    activeActivityRef.current = selectedActivity;
  }, [selectedActivity]);

  useEffect(() => {
    sequenceIndexRef.current = sequenceIndex;
  }, [sequenceIndex]);

  useEffect(() => {
    voiceCoachRef.current.setEnabled(voiceEnabled);
  }, [voiceEnabled]);

  useEffect(() => {
    const hasNative = voiceCoachRef.current.setLanguage(voiceLang);
    if (!hasNative && voiceLang !== "en") {
      setVoiceHint(
        "No local voice pack found for this language in your browser. Open in Microsoft Edge for natural Hindi/Marathi/Spanish female voices, or install the language speech pack in Windows Settings."
      );
    } else {
      setVoiceHint("");
    }
  }, [voiceLang]);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) window.clearInterval(transitionTimerRef.current);
    };
  }, []);

  const advanceToSequenceStep = (nextIndex: number) => {
    if (nextIndex >= sequence.length) return;
    const step = sequence[nextIndex];
    const base =
      STARTER_ACTIVITIES.find((a) => a.key === step.activityKey) || STARTER_ACTIVITIES[0];
    setSequenceIndex(nextIndex);
    setSelectedActivity({ ...base, targetDurationSec: step.durationSec });
    setTransitionSec(null);
    setSuryaStepIdx(0);
    lastSuryaStepRef.current = -1;
    voiceCoachRef.current.speak(`Now starting ${base.name}.`, { priority: true });
  };

  const triggerStepTransition = (completedActivity: ActivityConfig) => {
    // Save completed step automatically in sequence mode
    submitRehabLog({
      patient_id: patientId,
      exercise_key: completedActivity.key,
      exercise_name: completedActivity.name,
      activity_type: completedActivity.type,
      status: "completed",
      completion_pct: 100,
      actual_duration_sec: completedActivity.targetDurationSec,
      equipment_used: completedActivity.defaultEquipment,
      equipment_modified: modifiedMode,
      source: "cv_camera",
    }).catch(() => {});

    const nextIndex = sequenceIndexRef.current + 1;
    if (nextIndex >= sequence.length) {
      setSessionComplete(true);
      setSavedMsg("Full prescribed therapy sequence completed and saved!");
      voiceCoachRef.current.speak(
        "Amazing work. Your entire prescribed therapy sequence is complete.",
        { priority: true }
      );
      return;
    }

    const nextStep = sequence[nextIndex];
    const nextMeta = STARTER_ACTIVITIES.find((a) => a.key === nextStep.activityKey);
      voiceCoachRef.current.speak(
        getCoachText(voiceLang).restNext(nextMeta?.name || nextStep.activityKey),
        { priority: true }
      );
    setTransitionSec(5);
    if (transitionTimerRef.current) window.clearInterval(transitionTimerRef.current);
    transitionTimerRef.current = window.setInterval(() => {
      setTransitionSec((prev) => {
        if (prev === null || prev <= 1) {
          if (transitionTimerRef.current) window.clearInterval(transitionTimerRef.current);
          advanceToSequenceStep(nextIndex);
          return null;
        }
        return prev - 1;
      });
    }, 1000);
  };

  useEffect(() => {
    setEquipmentUsed(selectedActivity.defaultEquipment);
    setHoldSec(0);
    setReps(0);
    setSessionComplete(false);
    setSavedMsg("");
    setGuidance(null);
    holdAccumRef.current = 0;
    matchedStreakRef.current = 0;
    announcedCompleteRef.current = false;
    repPhaseRef.current = "down";
    scoreSamplesRef.current = [];
    confSamplesRef.current = [];
  }, [selectedActivity]);

  const stopCamera = () => {
    voiceCoachRef.current.stop();
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => () => stopCamera(), []);

  const startCamera = async () => {
    setCameraError("");
    setSavedMsg("");
    setLoadingModel(true);
    try {
      // Open webcam immediately so user doesn't wait on model download
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      setFeedback("Camera ready — loading pose model...");
      voiceCoachRef.current.speak(`Starting ${selectedActivity.name}. Get ready.`, {
        priority: true,
      });
      const landmarker = await loadPoseLandmarker();
      if (!streamRef.current) return;
      setLoadingModel(false);
      lastFrameRef.current = performance.now();

      const detectLoop = (now: number) => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || !streamRef.current) return;

        if (video.readyState >= 2) {
          if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
          }
          const deltaSec = Math.min(0.25, Math.max(0, (now - lastFrameRef.current) / 1000));
          lastFrameRef.current = now;

          const res = landmarker.detectForVideo(video, now);
          const ctx = canvas.getContext("2d");
          if (res.landmarks && res.landmarks[0]) {
            const currentAct = activeActivityRef.current;
            const lm = res.landmarks[0];
            const ev = evaluateActivityFrame(
              currentAct.key,
              lm,
              prevLandmarksRef.current,
              modifiedMode
            );
            prevLandmarksRef.current = lm;

            setMatched(ev.matched);
            setPostureOk(ev.postureOk);
            setPostureScore(ev.postureScore);
            setFormScore(ev.formScore);
            setConfidence(ev.confidence);
            setFeedback(ev.feedback);
            const spokenCue = buildSpokenCue(
              currentAct.key,
              ev.matched,
              ev.postureOk,
              ev.postureIssues[0],
              ev.phase,
              ev.feedback,
              voiceLangRef.current
            );
            if (spokenCue) {
              voiceCoachRef.current.speak(spokenCue);
            } else if (
              ev.matched &&
              (currentAct.key === "sukhasana_meditation" ||
                currentAct.key === "anulom_vilom" ||
                currentAct.key === "bhramari" ||
                currentAct.key === "box_breathing" ||
                currentAct.key === "tadasana" ||
                currentAct.key === "vrikshasana" ||
                currentAct.key === "balasana")
            ) {
              voiceCoachRef.current.maybeCueBreath(6200, currentAct.key);
            }
            if (ev.confidence >= 45) {
              scoreSamplesRef.current.push(ev.formScore);
              confSamplesRef.current.push(ev.confidence);
            }

            if (currentAct.type === "exercise") {
              if (ev.phase === "up" && repPhaseRef.current === "down") {
                repPhaseRef.current = "up";
              } else if (ev.phase === "down" && repPhaseRef.current === "up") {
                repPhaseRef.current = "down";
                setReps((prev) => {
                  const next = prev + 1;
                  if (currentAct.targetReps && next >= currentAct.targetReps) {
                    if (isSequenceMode && !announcedCompleteRef.current) {
                      announcedCompleteRef.current = true;
                      triggerStepTransition(currentAct);
                    } else {
                      setSessionComplete(true);
                      if (!announcedCompleteRef.current) {
                        announcedCompleteRef.current = true;
                        voiceCoachRef.current.speak("Well done. Your session is complete.", {
                          priority: true,
                        });
                      }
                    }
                  }
                  return next;
                });
              }
            } else if (ev.matched) {
              // Require 3 consecutive matched frames before advancing hold timer
              // so momentary flickers or brief posture shifts don't add seconds.
              matchedStreakRef.current += 1;
              if (matchedStreakRef.current >= 3) {
                holdAccumRef.current += deltaSec;
                const whole = Math.min(
                  currentAct.targetDurationSec,
                  Math.floor(holdAccumRef.current)
                );
                setHoldSec(whole);

                // Surya Namaskar 12-step guided cue progression
                if (currentAct.key === "surya_namaskar") {
                  const stepLen = currentAct.targetDurationSec / SURYA_NAMASKAR_STEPS.length;
                  const idx = Math.min(
                    SURYA_NAMASKAR_STEPS.length - 1,
                    Math.floor(holdAccumRef.current / Math.max(1, stepLen))
                  );
                  if (idx !== lastSuryaStepRef.current) {
                    lastSuryaStepRef.current = idx;
                    setSuryaStepIdx(idx);
                    voiceCoachRef.current.speak(SURYA_NAMASKAR_STEPS[idx], { priority: true });
                  }
                }

                if (whole >= currentAct.targetDurationSec && !announcedCompleteRef.current) {
                  announcedCompleteRef.current = true;
                  if (isSequenceMode) {
                    triggerStepTransition(currentAct);
                  } else {
                    setSessionComplete(true);
                    voiceCoachRef.current.speak("Well done. Your session is complete.", {
                      priority: true,
                    });
                  }
                }
              }
            } else {
              matchedStreakRef.current = 0;
            }

            if (ctx) drawPoseSkeleton(ctx, lm, canvas.width, canvas.height, ev.matched, ev.postureOk);
          } else {
            if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
            matchedStreakRef.current = 0;
            setMatched(false);
            setFeedback("Step into the camera frame so your posture can be detected.");
          }
        }
        rafRef.current = requestAnimationFrame(detectLoop);
      };

      rafRef.current = requestAnimationFrame(detectLoop);
    } catch (err: any) {
      setLoadingModel(false);
      setCameraError(
        err?.message ||
          "Could not access webcam or load MediaPipe model. You can still log manually from the Rehab Hub."
      );
    }
  };

  const progressPct =
    selectedActivity.type === "exercise" && selectedActivity.targetReps
      ? Math.min(100, Math.round((reps / selectedActivity.targetReps) * 100))
      : Math.min(100, Math.round((holdSec / selectedActivity.targetDurationSec) * 100));

  const saveSession = async (finalStatus: SessionStatus) => {
    setSaving(true);
    setCameraError("");
    const avgScore = scoreSamplesRef.current.length
      ? Math.round(
          scoreSamplesRef.current.reduce((a, b) => a + b, 0) / scoreSamplesRef.current.length
        )
      : null;
    const avgConf = confSamplesRef.current.length
      ? Math.round(
          confSamplesRef.current.reduce((a, b) => a + b, 0) / confSamplesRef.current.length
        )
      : null;

    try {
      await submitRehabLog({
        patient_id: patientId,
        exercise_key: selectedActivity.key,
        exercise_name: selectedActivity.name,
        activity_type: selectedActivity.type,
        status: finalStatus,
        completion_pct:
          finalStatus === "completed" ? 100 : finalStatus === "skipped" ? 0 : progressPct || 40,
        actual_duration_sec: Math.max(holdSec, 1),
        actual_reps: selectedActivity.type === "exercise" ? reps : null,
        form_score: avgScore,
        camera_confidence: avgConf,
        equipment_used: equipmentUsed || selectedActivity.defaultEquipment,
        equipment_modified: modifiedMode,
        modification_note: modifiedMode ? modNote || "Used modified posture/equipment" : undefined,
        discomfort_level: finalStatus === "stopped_discomfort" ? discomfortLevel : undefined,
        discomfort_location:
          finalStatus === "stopped_discomfort" ? discomfortLocation || undefined : undefined,
        discomfort_note:
          finalStatus === "stopped_discomfort" ? discomfortNote || undefined : undefined,
        source: "cv_camera",
      });
      stopCamera();
      setShowStopPrompt(false);
      setSavedMsg(
        finalStatus === "stopped_discomfort"
          ? "Saved as Stopped (Discomfort). Reminders paused and clinician flagged."
          : "Session saved to the shared patient–clinician record!"
      );
    } catch (err: any) {
      setCameraError(err?.message || "Failed to save session.");
    } finally {
      setSaving(false);
    }
  };

  const askOlostep = async (queryType: "form" | "equipment" | "discomfort_safety") => {
    setLoadingGuidance(true);
    setGuidanceError("");
    try {
      const res = await fetchRehabGuidance({
        activity: selectedActivity.name,
        query_type: queryType,
        equipment: selectedActivity.defaultEquipment,
      });
      setGuidance(res);
    } catch (err: any) {
      setGuidanceError(err?.message || "Could not load Olostep guidance.");
    } finally {
      setLoadingGuidance(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 -ml-2 mb-1"
              onClick={() => navigate("/rehab")}
            >
              <ArrowLeft className="w-4 h-4" /> Back to Recovery Hub
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 ml-3 mb-1"
              onClick={() => setVoiceEnabled((v) => !v)}
            >
              {voiceEnabled ? (
                <>
                  <Volume2 className="w-4 h-4 text-emerald-600" /> Voice Coach On
                </>
              ) : (
                <>
                  <VolumeX className="w-4 h-4 text-muted-foreground" /> Voice Coach Off
                </>
              )}
            </Button>
            <select
              aria-label="Voice coach language"
              value={voiceLang}
              onChange={(e) => {
                const next = e.target.value as CoachLanguage;
                setVoiceLang(next);
                voiceCoachRef.current.setLanguage(next);
                voiceCoachRef.current.speak(
                  getCoachText(next).starting(selectedActivity.name),
                  { priority: true }
                );
              }}
              className="ml-2 mb-1 h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-background px-2.5 text-xs font-medium"
            >
              {COACH_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
            {voiceHint && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">{voiceHint}</p>
            )}
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
            <Camera className="w-6 h-6 text-emerald-600" />
            Live CV Practice Session
          </h1>
          <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            Runs locally in your browser — raw webcam video never leaves your device.
          </p>
        </div>
      </div>

      {/* Sequence Progress Banner (when following Doctor's ordered therapy flow) */}
      {isSequenceMode && sequence.length > 0 && (
        <Card className="border-emerald-500/40 bg-emerald-500/5">
          <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="font-semibold text-sm text-emerald-700 dark:text-emerald-300">
                Prescribed Sequence — Step {sequenceIndex + 1} of {sequence.length}
              </div>
              <div className="text-muted-foreground">
                Current: <span className="font-medium text-foreground">{selectedActivity.name}</span>{" "}
                ({selectedActivity.targetDurationSec}s)
                {sequenceIndex + 1 < sequence.length && (
                  <>
                    {" "}
                    · Next:{" "}
                    <span className="font-medium">
                      {STARTER_ACTIVITIES.find((a) => a.key === sequence[sequenceIndex + 1].activityKey)
                        ?.name || sequence[sequenceIndex + 1].activityKey}
                    </span>
                  </>
                )}
              </div>
              {transitionSec !== null && (
                <div className="text-amber-600 dark:text-amber-400 font-semibold">
                  Resting {transitionSec}s — advancing automatically...
                </div>
              )}
            </div>
            {sequenceIndex + 1 < sequence.length && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => advanceToSequenceStep(sequenceIndex + 1)}
              >
                Skip to Next Step
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Surya Namaskar 12-Step Live Guide */}
      {selectedActivity.key === "surya_namaskar" && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-amber-800 dark:text-amber-200">
            Active Surya Namaskar Step: {SURYA_NAMASKAR_STEPS[suryaStepIdx]}
          </span>
          <span className="text-muted-foreground">
            {suryaStepIdx + 1} / {SURYA_NAMASKAR_STEPS.length}
          </span>
        </div>
      )}

      {/* Activity Switcher */}
      <div className="flex flex-wrap gap-2">
        {STARTER_ACTIVITIES.map((act) => (
          <button
            key={act.key}
            type="button"
            onClick={() => {
              stopCamera();
              setSelectedActivity(act);
            }}
            className={`px-3.5 py-2 rounded-xl border text-xs font-medium transition ${
              selectedActivity.key === act.key
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-background border-slate-300 dark:border-slate-700 hover:border-emerald-500/50"
            }`}
          >
            {act.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Camera Preview */}
        <Card className="lg:col-span-8 overflow-hidden">
          <CardContent className="p-0 relative bg-slate-950 aspect-[4/3] flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className="w-full h-full object-cover -scale-x-100"
            />
            <canvas
              ref={canvasRef}
              className="absolute inset-0 w-full h-full object-cover -scale-x-100 pointer-events-none"
            />
            {!cameraActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-200 p-6 text-center bg-slate-950/85">
                <Camera className="w-12 h-12 text-emerald-400 mb-3" />
                <div className="font-semibold text-base">{selectedActivity.name}</div>
                <p className="text-xs text-slate-400 max-w-md mt-1">
                  {selectedActivity.instruction}
                </p>
                <Button
                  className="mt-5 gap-2"
                  onClick={startCamera}
                  disabled={loadingModel}
                >
                  {loadingModel ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Loading Pose Model...
                    </>
                  ) : (
                    <>
                      <Camera className="w-4 h-4" /> Start Camera
                    </>
                  )}
                </Button>
              </div>
            )}

            {cameraActive && (
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                <Badge
                  className={
                    matched
                      ? "bg-emerald-600 text-white"
                      : "bg-amber-500 text-slate-950"
                  }
                >
                  {matched ? "Pose Matched" : "Adjusting"}
                </Badge>
                <Badge variant="outline" className="bg-black/60 text-white border-white/20">
                  Posture {postureOk ? `${postureScore}%` : `${postureScore}% ⚠`} · Form {formScore}% · Cam {confidence}%
                </Badge>
              </div>
            )}

            {cameraActive && (
              <div className="absolute bottom-3 left-3 right-3 rounded-xl bg-black/70 backdrop-blur-sm text-white px-4 py-2.5 text-xs flex items-center justify-between gap-3">
                <span>{feedback}</span>
                <span className="font-bold text-emerald-400 shrink-0">{progressPct}%</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Controls & Progress */}
        <div className="lg:col-span-4 space-y-4">
          <AsanaVisualGuide activityKey={selectedActivity.key} compact />
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Session Progress</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-center rounded-xl bg-slate-100 dark:bg-slate-900 p-4">
                <div className="text-3xl font-bold text-emerald-600">
                  {selectedActivity.type === "exercise"
                    ? `${reps} / ${selectedActivity.targetReps}`
                    : `${holdSec}s / ${selectedActivity.targetDurationSec}s`}
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  {selectedActivity.type === "exercise" ? "Reps Confirmed" : "Hold / Stillness"}
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 mt-3 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              {/* Modified Equipment Toggle */}
              <div className="space-y-2 text-xs">
                <label className="flex items-center gap-2 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={modifiedMode}
                    onChange={(e) => setModifiedMode(e.target.checked)}
                  />
                  <SlidersHorizontal className="w-3.5 h-3.5 text-amber-500" />
                  Modified / Different Equipment Mode
                </label>
                <p className="text-[11px] text-muted-foreground">
                  {selectedActivity.modifiedHint}
                </p>
                {modifiedMode && (
                  <div className="space-y-2 pt-1">
                    <input
                      type="text"
                      value={equipmentUsed}
                      onChange={(e) => setEquipmentUsed(e.target.value)}
                      placeholder="Equipment used (e.g., chair, towel)"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-background px-2.5 py-1.5"
                    />
                    <input
                      type="text"
                      value={modNote}
                      onChange={(e) => setModNote(e.target.value)}
                      placeholder="Brief modification note"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-background px-2.5 py-1.5"
                    />
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="space-y-2">
                {sessionComplete && (
                  <Button
                    className="w-full gap-2 bg-emerald-600 hover:bg-emerald-700"
                    onClick={() => saveSession("completed")}
                    disabled={saving}
                  >
                    <CheckCircle2 className="w-4 h-4" /> Confirm & Save Completed
                  </Button>
                )}
                {cameraActive && (
                  <>
                    <Button
                      variant="outline"
                      className="w-full gap-2"
                      onClick={() => setShowStopPrompt(true)}
                    >
                      <AlertTriangle className="w-4 h-4 text-amber-500" /> End Early / Report
                      Discomfort
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full gap-2"
                      onClick={stopCamera}
                    >
                      <CameraOff className="w-4 h-4" /> Stop Camera
                    </Button>
                  </>
                )}
                {!cameraActive && !sessionComplete && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => setShowStopPrompt(true)}
                  >
                    Log Without Camera (Partial / Discomfort)
                  </Button>
                )}
              </div>

              {cameraError && (
                <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 p-2.5 text-xs text-rose-700 dark:text-rose-300">
                  {cameraError}
                </div>
              )}
              {savedMsg && (
                <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-2.5 text-xs text-emerald-700 dark:text-emerald-300">
                  {savedMsg}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Privacy-Safe Olostep Guidance Card */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-cyan-600" />
                Olostep Safe Guidance
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-[11px] text-muted-foreground">
                General sourced info only — no personal health details or camera data are sent.
              </p>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  className="text-xs h-8"
                  onClick={() => askOlostep("form")}
                  disabled={loadingGuidance}
                >
                  Safe Form
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-xs h-8"
                  onClick={() => askOlostep("equipment")}
                  disabled={loadingGuidance}
                >
                  Substitutes
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-xs h-8"
                  onClick={() => askOlostep("discomfort_safety")}
                  disabled={loadingGuidance}
                >
                  When to Stop
                </Button>
              </div>
              {loadingGuidance && (
                <div className="text-xs text-muted-foreground flex items-center gap-2 pt-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Checking public sources...
                </div>
              )}
              {guidanceError && (
                <div className="text-xs text-amber-600 pt-1">{guidanceError}</div>
              )}
              {guidance && (
                <div className="mt-2 rounded-lg bg-slate-100 dark:bg-slate-900 p-2.5 text-[11px] space-y-2 max-h-56 overflow-y-auto">
                  <div className="whitespace-pre-wrap">{guidance.answer}</div>
                  {guidance.sources.length > 0 && (
                    <div className="space-y-1 pt-1 border-t border-slate-200 dark:border-slate-800">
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
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Early-Stop Prompt Modal */}
      {showStopPrompt && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle className="text-base">Why did this session end?</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { k: "partial", label: "Partial (time / tired)" },
                    { k: "stopped_discomfort", label: "Stopped (Discomfort)" },
                    { k: "skipped", label: "Skip today" },
                  ] as Array<{ k: SessionStatus; label: string }>
                ).map((item) => (
                  <button
                    key={item.k}
                    type="button"
                    onClick={() => setStopReason(item.k)}
                    className={`px-3 py-1.5 rounded-lg border font-medium ${
                      stopReason === item.k
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background border-slate-300 dark:border-slate-700"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {stopReason === "stopped_discomfort" && (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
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
                      <label className="block font-medium mb-1">Area</label>
                      <input
                        type="text"
                        value={discomfortLocation}
                        onChange={(e) => setDiscomfortLocation(e.target.value)}
                        placeholder="e.g., Knee / Shoulder"
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-background px-2.5 py-1.5"
                      />
                    </div>
                  </div>
                  <input
                    type="text"
                    value={discomfortNote}
                    onChange={(e) => setDiscomfortNote(e.target.value)}
                    placeholder="Brief note for your clinician"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-background px-2.5 py-1.5"
                  />
                  <p className="text-[11px] text-rose-600">
                    Reminders for this movement will pause automatically and your clinician will be
                    flagged.
                  </p>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" size="sm" onClick={() => setShowStopPrompt(false)}>
                  Cancel
                </Button>
                <Button size="sm" onClick={() => saveSession(stopReason)} disabled={saving}>
                  {saving ? "Saving..." : "Save Session"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
