/**
 * poseDetection.ts — Privacy-first browser Computer Vision module using
 * @mediapipe/tasks-vision (PoseLandmarker).
 *
 * Raw webcam frames NEVER leave the patient's device. Only structured session
 * summaries (completion %, hold duration, reps, form score, confidence) are sent
 * to the backend when the session ends.
 */
import { FilesetResolver, PoseLandmarker, type NormalizedLandmark } from "@mediapipe/tasks-vision";
import type { ActivityType } from "@/lib/rehabApi";

export interface ActivityConfig {
  key: string;
  name: string;
  type: ActivityType;
  targetDurationSec: number;
  targetReps?: number;
  defaultEquipment: string;
  instruction: string;
  modifiedHint: string;
}

export const STARTER_ACTIVITIES: ActivityConfig[] = [
  {
    key: "tadasana",
    name: "Tadasana (Mountain Pose)",
    type: "asana",
    targetDurationSec: 30,
    defaultEquipment: "Yoga mat",
    instruction: "Stand tall, shoulders relaxed and level, spine upright, arms by your sides.",
    modifiedHint: "Chair-seated upright posture is accepted in Modified mode.",
  },
  {
    key: "vrikshasana",
    name: "Vrikshasana (Tree Pose)",
    type: "asana",
    targetDurationSec: 25,
    defaultEquipment: "Yoga mat (optional wall support)",
    instruction: "Balance on one straight leg and bend the other knee outward.",
    modifiedHint: "Keep toes resting on the floor or hold a wall/chair for balance.",
  },
  {
    key: "arm_raises",
    name: "Guided Overhead Arm Raises",
    type: "exercise",
    targetDurationSec: 45,
    targetReps: 8,
    defaultEquipment: "Light resistance band",
    instruction: "Slowly raise both arms above shoulder level, then lower with control.",
    modifiedHint: "Use a folded towel or bodyweight with smaller range of motion.",
  },
  {
    key: "sukhasana_meditation",
    name: "Sukhasana Seated Breathing",
    type: "meditation",
    targetDurationSec: 60,
    defaultEquipment: "Cushion or chair",
    instruction: "Sit upright and remain calm and still while taking slow, steady breaths.",
    modifiedHint: "Sitting back-supported in a chair works smoothly.",
  },
];

// MediaPipe BlazePose landmark indices
const LM = {
  NOSE: 0,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
} as const;

const POSE_CONNECTIONS: Array<[number, number]> = [
  [LM.LEFT_SHOULDER, LM.RIGHT_SHOULDER],
  [LM.LEFT_SHOULDER, LM.LEFT_ELBOW],
  [LM.LEFT_ELBOW, LM.LEFT_WRIST],
  [LM.RIGHT_SHOULDER, LM.RIGHT_ELBOW],
  [LM.RIGHT_ELBOW, LM.RIGHT_WRIST],
  [LM.LEFT_SHOULDER, LM.LEFT_HIP],
  [LM.RIGHT_SHOULDER, LM.RIGHT_HIP],
  [LM.LEFT_HIP, LM.RIGHT_HIP],
  [LM.LEFT_HIP, LM.LEFT_KNEE],
  [LM.LEFT_KNEE, LM.LEFT_ANKLE],
  [LM.RIGHT_HIP, LM.RIGHT_KNEE],
  [LM.RIGHT_KNEE, LM.RIGHT_ANKLE],
];

let cachedLandmarker: PoseLandmarker | null = null;

export async function loadPoseLandmarker(): Promise<PoseLandmarker> {
  if (cachedLandmarker) return cachedLandmarker;
  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
  );
  cachedLandmarker = await PoseLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath:
        "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
      delegate: "GPU",
    },
    runningMode: "VIDEO",
    numPoses: 1,
  });
  return cachedLandmarker;
}

export function angleBetween(
  a: NormalizedLandmark,
  b: NormalizedLandmark,
  c: NormalizedLandmark
): number {
  const ab = { x: a.x - b.x, y: a.y - b.y };
  const cb = { x: c.x - b.x, y: c.y - b.y };
  const dot = ab.x * cb.x + ab.y * cb.y;
  const magAB = Math.hypot(ab.x, ab.y);
  const magCB = Math.hypot(cb.x, cb.y);
  if (magAB === 0 || magCB === 0) return 0;
  const cosine = Math.max(-1, Math.min(1, dot / (magAB * magCB)));
  return (Math.acos(cosine) * 180) / Math.PI;
}

function visibilityScore(landmarks: NormalizedLandmark[], indices: number[]): number {
  const total = indices.reduce((acc, idx) => acc + (landmarks[idx]?.visibility ?? 0.5), 0);
  return Math.round((total / indices.length) * 100);
}

export interface FrameEvaluation {
  matched: boolean;
  formScore: number;
  confidence: number;
  feedback: string;
  phase?: "up" | "down" | "neutral";
}

export function evaluateActivityFrame(
  activityKey: string,
  landmarks: NormalizedLandmark[],
  previousLandmarks: NormalizedLandmark[] | null,
  modifiedMode: boolean
): FrameEvaluation {
  const ls = landmarks[LM.LEFT_SHOULDER];
  const rs = landmarks[LM.RIGHT_SHOULDER];
  const lh = landmarks[LM.LEFT_HIP];
  const rh = landmarks[LM.RIGHT_HIP];
  const lw = landmarks[LM.LEFT_WRIST];
  const rw = landmarks[LM.RIGHT_WRIST];
  const lk = landmarks[LM.LEFT_KNEE];
  const rk = landmarks[LM.RIGHT_KNEE];
  const la = landmarks[LM.LEFT_ANKLE];
  const ra = landmarks[LM.RIGHT_ANKLE];
  const nose = landmarks[LM.NOSE];

  const confidence = visibilityScore(landmarks, [
    LM.LEFT_SHOULDER,
    LM.RIGHT_SHOULDER,
    LM.LEFT_HIP,
    LM.RIGHT_HIP,
  ]);

  if (confidence < 45) {
    return {
      matched: false,
      formScore: 0,
      confidence,
      feedback: "Move slightly back so your shoulders and hips are clearly visible.",
    };
  }

  const shoulderTilt = Math.abs(ls.y - rs.y);
  const shoulderMidX = (ls.x + rs.x) / 2;
  const hipMidX = (lh.x + rh.x) / 2;
  const spineLean = Math.abs(shoulderMidX - hipMidX);

  if (activityKey === "tadasana") {
    const tiltLimit = modifiedMode ? 0.08 : 0.05;
    const leanLimit = modifiedMode ? 0.1 : 0.06;
    const upright = shoulderTilt <= tiltLimit && spineLean <= leanLimit;
    const score = Math.max(
      0,
      Math.min(100, Math.round(100 - shoulderTilt * 450 - spineLean * 380))
    );
    return {
      matched: upright,
      formScore: score,
      confidence,
      feedback: upright
        ? "Aligned — hold steady and breathe evenly."
        : "Level your shoulders and bring your torso upright.",
    };
  }

  if (activityKey === "vrikshasana") {
    const leftKneeAngle = angleBetween(lh, lk, la);
    const rightKneeAngle = angleBetween(rh, rk, ra);
    const ankleHeightDiff = Math.abs(la.y - ra.y);
    const bentLimit = modifiedMode ? 158 : 138;
    const liftedDiff = modifiedMode ? 0.04 : 0.08;
    const oneLegBent =
      (leftKneeAngle < bentLimit && rightKneeAngle > 155) ||
      (rightKneeAngle < bentLimit && leftKneeAngle > 155);
    const matched = oneLegBent || ankleHeightDiff > liftedDiff;
    const score = matched
      ? Math.max(70, Math.min(100, Math.round(92 - spineLean * 220)))
      : Math.max(30, Math.round(55 - spineLean * 120));
    return {
      matched,
      formScore: score,
      confidence,
      feedback: matched
        ? "Great balance — holding Tree Pose."
        : modifiedMode
        ? "Bend one knee slightly with toes resting on the floor or use wall support."
        : "Bend one knee outward and lift that foot gently above your ankle.",
    };
  }

  if (activityKey === "arm_raises") {
    const leftArmAngle = angleBetween(lh, ls, lw);
    const rightArmAngle = angleBetween(rh, rs, rw);
    const avgAngle = (leftArmAngle + rightArmAngle) / 2;
    const upThreshold = modifiedMode ? 105 : 135;
    const downThreshold = 55;
    const phase: "up" | "down" | "neutral" =
      avgAngle >= upThreshold ? "up" : avgAngle <= downThreshold ? "down" : "neutral";
    const score = Math.max(
      40,
      Math.min(100, Math.round(60 + Math.min(avgAngle, 160) / 4))
    );
    return {
      matched: phase !== "neutral",
      formScore: score,
      confidence,
      phase,
      feedback:
        phase === "up"
          ? "Arms raised! Lower slowly."
          : phase === "down"
          ? "Ready — raise both arms overhead."
          : "Keep moving smoothly through the range.",
    };
  }

  // Meditation / Pranayama stillness & upright posture check
  let motion = 0;
  if (previousLandmarks) {
    const prevNose = previousLandmarks[LM.NOSE];
    const prevLs = previousLandmarks[LM.LEFT_SHOULDER];
    const prevRs = previousLandmarks[LM.RIGHT_SHOULDER];
    motion =
      Math.hypot(nose.x - prevNose.x, nose.y - prevNose.y) +
      Math.hypot(ls.x - prevLs.x, ls.y - prevLs.y) +
      Math.hypot(rs.x - prevRs.x, rs.y - prevRs.y);
  }
  const uprightLimit = modifiedMode ? 0.12 : 0.08;
  const stillnessLimit = modifiedMode ? 0.055 : 0.035;
  const matched = spineLean <= uprightLimit && motion <= stillnessLimit;
  const score = Math.max(
    0,
    Math.min(100, Math.round(100 - spineLean * 320 - motion * 900))
  );
  return {
    matched,
    formScore: score,
    confidence,
    feedback: matched
      ? "Calm & steady — continue slow, even breathing."
      : spineLean > uprightLimit
      ? "Gently straighten your back and relax your shoulders."
      : "Pause and settle into stillness.",
  };
}

export function drawPoseSkeleton(
  ctx: CanvasRenderingContext2D,
  landmarks: NormalizedLandmark[],
  width: number,
  height: number,
  matched: boolean
) {
  ctx.clearRect(0, 0, width, height);
  ctx.lineWidth = 3;
  ctx.strokeStyle = matched ? "#10b981" : "#f59e0b";
  ctx.fillStyle = matched ? "#34d399" : "#fbbf24";

  for (const [startIdx, endIdx] of POSE_CONNECTIONS) {
    const a = landmarks[startIdx];
    const b = landmarks[endIdx];
    if (!a || !b) continue;
    ctx.beginPath();
    ctx.moveTo(a.x * width, a.y * height);
    ctx.lineTo(b.x * width, b.y * height);
    ctx.stroke();
  }

  for (const lm of landmarks) {
    if ((lm.visibility ?? 1) < 0.35) continue;
    ctx.beginPath();
    ctx.arc(lm.x * width, lm.y * height, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}
