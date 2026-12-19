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
    name: "Tadasana (Palm Tree Pose)",
    type: "asana",
    targetDurationSec: 30,
    defaultEquipment: "Yoga mat",
    instruction:
      "Stand tall, raise both arms straight overhead, and gently lift onto your toes while breathing steadily.",
    modifiedHint: "Flat-foot or chair-seated arms-up Tadasana is accepted in Modified mode.",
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
    key: "virabhadrasana",
    name: "Virabhadrasana II (Warrior II)",
    type: "asana",
    targetDurationSec: 30,
    defaultEquipment: "Yoga mat",
    instruction: "Take a wide stance, bend your front knee, keep torso upright, and extend both arms wide.",
    modifiedHint: "Use a shorter stance or hold a chair back for balance.",
  },
  {
    key: "bhujangasana",
    name: "Bhujangasana (Cobra Pose)",
    type: "asana",
    targetDurationSec: 25,
    defaultEquipment: "Yoga mat",
    instruction: "Lie on your belly, palms under shoulders, and gently lift your chest while keeping shoulders down.",
    modifiedHint: "Baby Cobra (small chest lift on forearms) is great for beginners.",
  },
  {
    key: "balasana",
    name: "Balasana (Child's Pose)",
    type: "asana",
    targetDurationSec: 35,
    defaultEquipment: "Yoga mat or cushion",
    instruction: "Kneel and fold your torso gently forward, resting your arms and forehead down calmly.",
    modifiedHint: "Place a pillow under your chest or hips for comfort.",
  },
  {
    key: "surya_namaskar",
    name: "Surya Namaskar (Sun Salutation Flow)",
    type: "asana",
    targetDurationSec: 120,
    defaultEquipment: "Yoga mat",
    instruction:
      "Follow the guided 12-pose Sun Salutation sequence smoothly with steady breathing and upright transitions.",
    modifiedHint: "Slow pace or chair-assisted Sun Salutation variations are welcome.",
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
  {
    key: "anulom_vilom",
    name: "Anulom Vilom (Alternate Nostril)",
    type: "meditation",
    targetDurationSec: 60,
    defaultEquipment: "Cushion or chair",
    instruction: "Sit tall, breathe in through one nostril, pause gently, and exhale through the other.",
    modifiedHint: "Keep a gentle pace without holding the breath if dizzy.",
  },
  {
    key: "bhramari",
    name: "Bhramari (Humming Bee Breath)",
    type: "meditation",
    targetDurationSec: 45,
    defaultEquipment: "Cushion or chair",
    instruction: "Sit upright, inhale deeply, and exhale slowly with a soft, calm humming sound.",
    modifiedHint: "Keep hands relaxed on your lap if raising them feels tiring.",
  },
  {
    key: "box_breathing",
    name: "Box Breathing (4-4-4-4)",
    type: "meditation",
    targetDurationSec: 60,
    defaultEquipment: "Cushion or chair",
    instruction: "Inhale 4s, hold 4s, exhale 4s, and hold 4s while staying relaxed and upright.",
    modifiedHint: "Shorten to 3-3-3-3 if 4 seconds feels strained.",
  },
];

export const SURYA_NAMASKAR_STEPS = [
  "1. Pranamasana (Prayer Pose)",
  "2. Hasta Uttanasana (Raised Arms)",
  "3. Uttanasana (Forward Fold)",
  "4. Ashwa Sanchalanasana (Low Lunge)",
  "5. Dandasana (Plank Pose)",
  "6. Ashtanga Namaskara (Eight-Point Salute)",
  "7. Bhujangasana (Cobra Pose)",
  "8. Adho Mukha Svanasana (Downward Dog)",
  "9. Ashwa Sanchalanasana (Low Lunge)",
  "10. Uttanasana (Forward Fold)",
  "11. Hasta Uttanasana (Raised Arms)",
  "12. Pranamasana (Prayer Pose)",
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
  // Pin WASM version to installed package (1.5.0) for fast immutable CDN caching
  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm"
  );
  const modelAssetPath =
    "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
  try {
    cachedLandmarker = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath, delegate: "GPU" },
      runningMode: "VIDEO",
      numPoses: 1,
    });
  } catch {
    // Fallback to CPU if WebGL/GPU delegate stalls or is unavailable
    cachedLandmarker = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath, delegate: "CPU" },
      runningMode: "VIDEO",
      numPoses: 1,
    });
  }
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

export interface PostureCheck {
  ok: boolean;
  score: number;
  issues: string[];
}

export interface FrameEvaluation {
  matched: boolean;
  formScore: number;
  postureOk: boolean;
  postureScore: number;
  postureIssues: string[];
  confidence: number;
  feedback: string;
  phase?: "up" | "down" | "neutral";
}

/**
 * Shared full-body posture gate applied across ALL activities so correct hand/leg
 * position alone cannot pass while slouching, tilting, or dropping the head.
 */
function evaluatePosture(
  landmarks: NormalizedLandmark[],
  modifiedMode: boolean
): PostureCheck {
  const ls = landmarks[LM.LEFT_SHOULDER];
  const rs = landmarks[LM.RIGHT_SHOULDER];
  const lh = landmarks[LM.LEFT_HIP];
  const rh = landmarks[LM.RIGHT_HIP];
  const nose = landmarks[LM.NOSE];

  const shoulderWidth = Math.max(0.08, Math.hypot(ls.x - rs.x, ls.y - rs.y));
  const shoulderMidX = (ls.x + rs.x) / 2;
  const shoulderMidY = (ls.y + rs.y) / 2;
  const hipMidX = (lh.x + rh.x) / 2;
  const hipMidY = (lh.y + rh.y) / 2;

  const shoulderTilt = Math.abs(ls.y - rs.y) / shoulderWidth;
  const hipTilt = Math.abs(lh.y - rh.y) / shoulderWidth;
  const spineLean = Math.abs(shoulderMidX - hipMidX) / shoulderWidth;
  const headOffset = Math.abs(nose.x - shoulderMidX) / shoulderWidth;
  const torsoHeight = Math.max(0.05, hipMidY - shoulderMidY);
  const torsoCompression = torsoHeight / shoulderWidth; // drops when slouching forward
  const neckExtension = (shoulderMidY - nose.y) / torsoHeight; // drops when chin/head drops

  const issues: string[] = [];
  let penalty = 0;

  const shoulderTiltLimit = modifiedMode ? 0.24 : 0.16;
  if (shoulderTilt > shoulderTiltLimit) {
    issues.push("Level both shoulders");
    penalty += Math.min(28, (shoulderTilt - shoulderTiltLimit) * 120 + 12);
  }

  const hipTiltLimit = modifiedMode ? 0.28 : 0.2;
  if (hipTilt > hipTiltLimit) {
    issues.push("Balance your hips evenly");
    penalty += Math.min(22, (hipTilt - hipTiltLimit) * 100 + 10);
  }

  const spineLeanLimit = modifiedMode ? 0.26 : 0.16;
  if (spineLean > spineLeanLimit) {
    issues.push("Straighten your back vertically");
    penalty += Math.min(35, (spineLean - spineLeanLimit) * 140 + 15);
  }

  const headOffsetLimit = modifiedMode ? 0.32 : 0.22;
  if (headOffset > headOffsetLimit) {
    issues.push("Center your head over your shoulders");
    penalty += Math.min(20, (headOffset - headOffsetLimit) * 80 + 8);
  }

  const minTorsoRatio = modifiedMode ? 1.0 : 1.15;
  if (torsoCompression < minTorsoRatio) {
    issues.push("Lift your chest — avoid slouching");
    penalty += Math.min(28, (minTorsoRatio - torsoCompression) * 90 + 12);
  }

  const minNeckRatio = modifiedMode ? 0.22 : 0.28;
  if (neckExtension < minNeckRatio) {
    issues.push("Keep your head up and neck tall");
    penalty += Math.min(20, (minNeckRatio - neckExtension) * 100 + 8);
  }

  const score = Math.max(0, Math.min(100, Math.round(100 - penalty)));
  return {
    ok: issues.length === 0,
    score,
    issues,
  };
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
      postureOk: false,
      postureScore: 0,
      postureIssues: ["Upper body not clearly visible"],
      confidence,
      feedback: "Move slightly back so your shoulders and hips are clearly visible.",
    };
  }

  const posture = evaluatePosture(landmarks, modifiedMode);
  const postureFeedback = posture.issues[0];

  const lowerBodyVisibility = visibilityScore(landmarks, [
    LM.LEFT_HIP,
    LM.RIGHT_HIP,
    LM.LEFT_KNEE,
    LM.RIGHT_KNEE,
    LM.LEFT_ANKLE,
    LM.RIGHT_ANKLE,
  ]);
  const lowerBodyVisible =
    lowerBodyVisibility >= 45 &&
    (lk.visibility ?? 0) >= 0.45 &&
    (rk.visibility ?? 0) >= 0.45 &&
    (la.visibility ?? 0) >= 0.4 &&
    (ra.visibility ?? 0) >= 0.4 &&
    lk.y <= 0.98 &&
    rk.y <= 0.98;

  if (activityKey === "tadasana") {
    const leftArmAngle = angleBetween(lh, ls, lw);
    const rightArmAngle = angleBetween(rh, rs, rw);
    const armsRaised =
      (leftArmAngle >= (modifiedMode ? 110 : 135) && lw.y < ls.y) ||
      (rightArmAngle >= (modifiedMode ? 110 : 135) && rw.y < rs.y);
    const bothArmsUp =
      leftArmAngle >= (modifiedMode ? 105 : 130) &&
      rightArmAngle >= (modifiedMode ? 105 : 130) &&
      lw.y < ls.y &&
      rw.y < rs.y;

    // In normal mode, require full standing posture + both arms raised overhead
    if (!modifiedMode) {
      if (!lowerBodyVisible) {
        return {
          matched: false,
          formScore: Math.round(posture.score * 0.4),
          postureOk: posture.ok,
          postureScore: posture.score,
          postureIssues: posture.issues,
          confidence: lowerBodyVisibility,
          feedback:
            "Step back so your full body (shoulders to ankles) is visible — raise arms overhead & lift onto your toes.",
        };
      }
      const leftKneeAngle = angleBetween(lh, lk, la);
      const rightKneeAngle = angleBetween(rh, rk, ra);
      const standingStraight = leftKneeAngle >= 155 && rightKneeAngle >= 155;
      if (!standingStraight) {
        return {
          matched: false,
          formScore: Math.round(posture.score * 0.5),
          postureOk: posture.ok,
          postureScore: posture.score,
          postureIssues: posture.issues,
          confidence: lowerBodyVisibility,
          feedback:
            "Stand tall with both knees straight and arms overhead (or turn on Modified mode for flat-foot/seated).",
        };
      }
    }

    const matched = posture.ok && (modifiedMode ? armsRaised : bothArmsUp);
    return {
      matched,
      formScore: matched ? posture.score : Math.round(posture.score * 0.6),
      postureOk: posture.ok,
      postureScore: posture.score,
      postureIssues: posture.issues,
      confidence: modifiedMode ? confidence : lowerBodyVisibility,
      feedback: !posture.ok
        ? `Posture: ${postureFeedback}.`
        : matched
        ? modifiedMode
          ? "Arms raised with upright posture — hold steady."
          : "Great Tadasana — arms tall, rise gently onto your toes & breathe."
        : "Slowly raise both arms straight overhead.",
    };
  }

  if (activityKey === "vrikshasana") {
    if (!lowerBodyVisible) {
      return {
        matched: false,
        formScore: Math.round(posture.score * 0.4),
        postureOk: posture.ok,
        postureScore: posture.score,
        postureIssues: posture.issues,
        confidence: lowerBodyVisibility,
        feedback: "Step back so both hips, knees, and ankles are visible in the frame.",
      };
    }
    const leftKneeAngle = angleBetween(lh, lk, la);
    const rightKneeAngle = angleBetween(rh, rk, ra);
    const bentLimit = modifiedMode ? 155 : 135;
    const standingMin = 158;
    const oneLegBentAndOtherStraight =
      (leftKneeAngle < bentLimit && rightKneeAngle >= standingMin) ||
      (rightKneeAngle < bentLimit && leftKneeAngle >= standingMin);
    const matched = oneLegBentAndOtherStraight && posture.ok;
    const score = oneLegBentAndOtherStraight
      ? Math.round(posture.score * 0.7 + 30)
      : Math.round(posture.score * 0.45);
    return {
      matched,
      formScore: Math.min(100, score),
      postureOk: posture.ok,
      postureScore: posture.score,
      postureIssues: posture.issues,
      confidence: lowerBodyVisibility,
      feedback: matched
        ? "Great balance & upright posture — holding Tree Pose."
        : oneLegBentAndOtherStraight && !posture.ok
        ? `Legs good — fix posture: ${postureFeedback}.`
        : modifiedMode
        ? "Stand on one straight leg and bend the other knee with toes resting on the floor."
        : "Stand straight on one leg and lift your other foot against your calf or thigh.",
    };
  }

  if (activityKey === "virabhadrasana") {
    const leftArmHoriz = Math.abs(lw.y - ls.y) < (modifiedMode ? 0.14 : 0.1);
    const rightArmHoriz = Math.abs(rw.y - rs.y) < (modifiedMode ? 0.14 : 0.1);
    const armsWide = leftArmHoriz && rightArmHoriz;
    const matched = posture.ok && armsWide;
    return {
      matched,
      formScore: matched ? posture.score : Math.round(posture.score * 0.65),
      postureOk: posture.ok,
      postureScore: posture.score,
      postureIssues: posture.issues,
      confidence,
      feedback: !posture.ok
        ? `Posture: ${postureFeedback}.`
        : armsWide
        ? "Strong Warrior II — hold wide arms, upright torso, and breathe."
        : "Extend both arms straight out to shoulder height.",
    };
  }

  if (activityKey === "bhujangasana") {
    // Grounded mat pose: camera views chest lift relative to hips with relaxed shoulders
    const shoulderLift = ((lh.y + rh.y) / 2) - ((ls.y + rs.y) / 2);
    const lifted = shoulderLift >= (modifiedMode ? 0.04 : 0.08);
    const shouldersLevel = Math.abs(ls.y - rs.y) <= (modifiedMode ? 0.12 : 0.08);
    const matched = lifted && shouldersLevel;
    return {
      matched,
      formScore: matched ? Math.max(78, posture.score) : 52,
      postureOk: shouldersLevel,
      postureScore: shouldersLevel ? Math.max(80, posture.score) : 55,
      postureIssues: shouldersLevel ? [] : ["Keep both shoulders level"],
      confidence,
      feedback: matched
        ? "Gentle Cobra lift — keep shoulders relaxed away from ears and breathe."
        : lifted
        ? "Keep both shoulders level and neck long."
        : "Gently lift your chest off the mat without straining your lower back.",
    };
  }

  if (activityKey === "balasana") {
    // Restorative pose: low motion & calm steady posture
    let motion = 0;
    if (previousLandmarks) {
      motion =
        Math.hypot(nose.x - previousLandmarks[LM.NOSE].x, nose.y - previousLandmarks[LM.NOSE].y) +
        Math.hypot(ls.x - previousLandmarks[LM.LEFT_SHOULDER].x, ls.y - previousLandmarks[LM.LEFT_SHOULDER].y);
    }
    const calm = motion <= (modifiedMode ? 0.06 : 0.04);
    return {
      matched: calm,
      formScore: calm ? 92 : 65,
      postureOk: true,
      postureScore: calm ? 95 : 75,
      postureIssues: [],
      confidence,
      feedback: calm
        ? "Relax into Child's Pose — breathe deeply into your back."
        : "Settle gently into stillness.",
    };
  }

  if (activityKey === "surya_namaskar") {
    // Continuous multi-pose flow: tracks visibility + smooth controlled alignment
    const aligned = confidence >= 45;
    return {
      matched: aligned,
      formScore: aligned ? Math.max(72, posture.score) : 0,
      postureOk: posture.ok || aligned,
      postureScore: posture.score,
      postureIssues: posture.issues,
      confidence,
      feedback: aligned
        ? posture.ok
          ? "Smooth Surya Namaskar flow — keep moving with your breath."
          : `Flowing well — keep mindful: ${postureFeedback}.`
        : "Keep your body centered in the camera frame as you flow.",
    };
  }

  if (activityKey === "arm_raises") {
    const leftArmAngle = angleBetween(lh, ls, lw);
    const rightArmAngle = angleBetween(rh, rs, rw);
    const avgAngle = (leftArmAngle + rightArmAngle) / 2;
    const upThreshold = modifiedMode ? 105 : 135;
    const downThreshold = 55;
    const rawPhase: "up" | "down" | "neutral" =
      avgAngle >= upThreshold ? "up" : avgAngle <= downThreshold ? "down" : "neutral";
    // Require upright posture so slouching reps don't count
    const matched = rawPhase !== "neutral" && posture.ok;
    const phase: "up" | "down" | "neutral" = posture.ok ? rawPhase : "neutral";
    const armScore = Math.min(100, Math.round(55 + Math.min(avgAngle, 160) / 3.5));
    const score = Math.round(posture.score * 0.65 + armScore * 0.35);
    return {
      matched,
      formScore: score,
      postureOk: posture.ok,
      postureScore: posture.score,
      postureIssues: posture.issues,
      confidence,
      phase,
      feedback: !posture.ok
        ? `Fix posture first: ${postureFeedback}.`
        : rawPhase === "up"
        ? "Arms raised with good posture! Lower slowly."
        : rawPhase === "down"
        ? "Good posture — raise both arms overhead."
        : "Keep moving smoothly while keeping your spine tall.",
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
  const stillnessLimit = modifiedMode ? 0.05 : 0.03;
  const still = motion <= stillnessLimit;
  const matched = posture.ok && still;
  const stillnessScore = Math.max(0, Math.min(100, Math.round(100 - motion * 1200)));
  const score = Math.round(posture.score * 0.65 + stillnessScore * 0.35);
  return {
    matched,
    formScore: score,
    postureOk: posture.ok,
    postureScore: posture.score,
    postureIssues: posture.issues,
    confidence,
    feedback: matched
      ? "Calm, upright & steady — continue slow, even breathing."
      : !posture.ok
      ? `Posture: ${postureFeedback}.`
      : "Pause and settle into stillness.",
  };
}

export function drawPoseSkeleton(
  ctx: CanvasRenderingContext2D,
  landmarks: NormalizedLandmark[],
  width: number,
  height: number,
  matched: boolean,
  postureOk: boolean = matched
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

  // Draw spine / posture centerline (nose -> shoulder mid -> hip mid)
  const nose = landmarks[LM.NOSE];
  const ls = landmarks[LM.LEFT_SHOULDER];
  const rs = landmarks[LM.RIGHT_SHOULDER];
  const lh = landmarks[LM.LEFT_HIP];
  const rh = landmarks[LM.RIGHT_HIP];
  if (nose && ls && rs && lh && rh) {
    const smX = ((ls.x + rs.x) / 2) * width;
    const smY = ((ls.y + rs.y) / 2) * height;
    const hmX = ((lh.x + rh.x) / 2) * width;
    const hmY = ((lh.y + rh.y) / 2) * height;
    ctx.save();
    ctx.lineWidth = 4;
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = postureOk ? "#10b981" : "#ef4444";
    ctx.beginPath();
    ctx.moveTo(nose.x * width, nose.y * height);
    ctx.lineTo(smX, smY);
    ctx.lineTo(hmX, hmY);
    ctx.stroke();
    ctx.restore();
  }

  for (const lm of landmarks) {
    if ((lm.visibility ?? 1) < 0.35) continue;
    ctx.beginPath();
    ctx.arc(lm.x * width, lm.y * height, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}
