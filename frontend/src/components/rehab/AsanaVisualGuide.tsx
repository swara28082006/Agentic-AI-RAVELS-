import { useMemo } from "react";

interface AsanaVisualGuideProps {
  activityKey: string;
  compact?: boolean;
}

const POSE_STEPS: Record<string, { title: string; sanskrit: string; cues: string[] }> = {
  tadasana: {
    title: "Palm Tree Pose",
    sanskrit: "Tadasana",
    cues: [
      "Stand tall and stretch both arms straight overhead",
      "Gently lift your heels onto your toes (tippy toes)",
      "Keep spine upright, legs straight, and breathe evenly",
    ],
  },
  vrikshasana: {
    title: "Tree Pose",
    sanskrit: "Vrikshasana",
    cues: [
      "Keep standing leg straight and steady",
      "Bend the other knee out, foot on calf or thigh",
      "Back upright, palms together, focus forward",
    ],
  },
  arm_raises: {
    title: "Overhead Arm Raises",
    sanskrit: "Urdhva Hasta",
    cues: [
      "Stand or sit tall with neutral spine",
      "Inhale as both arms lift slowly overhead",
      "Exhale as arms lower smoothly with control",
    ],
  },
  virabhadrasana: {
    title: "Warrior II",
    sanskrit: "Virabhadrasana II",
    cues: [
      "Wide stance, front knee bent gently over ankle",
      "Back leg straight, torso upright in the center",
      "Extend both arms wide at shoulder height",
    ],
  },
  bhujangasana: {
    title: "Cobra Pose",
    sanskrit: "Bhujangasana",
    cues: [
      "Lie on belly, palms softly beneath shoulders",
      "Inhale and lift chest gently without straining back",
      "Keep elbows slightly bent & shoulders relaxed",
    ],
  },
  balasana: {
    title: "Child's Pose",
    sanskrit: "Balasana",
    cues: [
      "Kneel comfortably and fold torso forward",
      "Stretch arms ahead or rest them beside hips",
      "Soften neck and breathe deeply into your back",
    ],
  },
  surya_namaskar: {
    title: "Sun Salutation Flow",
    sanskrit: "Surya Namaskar (12 Steps)",
    cues: [
      "Flows smoothly through 12 classic poses",
      "Sync each lift with inhale & each fold with exhale",
      "Follow live step cues on screen and audio",
    ],
  },
  sukhasana_meditation: {
    title: "Seated Breathing",
    sanskrit: "Sukhasana",
    cues: [
      "Sit comfortably with hips grounded & back tall",
      "Rest hands softly on knees, shoulders down",
      "Inhale 4s · hold softly · exhale 4s",
    ],
  },
  anulom_vilom: {
    title: "Alternate Nostril",
    sanskrit: "Anulom Vilom",
    cues: [
      "Sit upright with spine relaxed and tall",
      "Inhale gently through one nostril, exhale the other",
      "Keep shoulders soft and pace steady",
    ],
  },
  bhramari: {
    title: "Humming Bee Breath",
    sanskrit: "Bhramari Pranayama",
    cues: [
      "Sit tall, close eyes softly if comfortable",
      "Inhale deeply through the nose",
      "Exhale with a calm, gentle humming sound",
    ],
  },
  box_breathing: {
    title: "Box Breathing",
    sanskrit: "4-4-4-4 Rhythm",
    cues: [
      "Inhale slowly for 4 seconds",
      "Hold gently for 4 seconds, shoulders relaxed",
      "Exhale 4s · pause empty 4s · repeat",
    ],
  },
};

function PoseSVG({ activityKey }: { activityKey: string }) {
  if (activityKey === "vrikshasana") {
    return (
      <svg viewBox="0 0 180 200" className="w-full h-full" aria-label="Vrikshasana Tree Pose guide">
        {/* Subtle mat */}
        <ellipse cx="90" cy="182" rx="56" ry="7" className="fill-emerald-500/15" />
        {/* Alignment centerline */}
        <line
          x1="90"
          y1="16"
          x2="90"
          y2="180"
          strokeDasharray="4 4"
          className="stroke-emerald-500/45"
          strokeWidth="1.5"
        />
        {/* Subtle breathing/balance halo */}
        <circle cx="90" cy="36" r="20" className="fill-emerald-500/10">
          <animate attributeName="r" values="16;24;16" dur="4s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.3;0.7;0.3" dur="4s" repeatCount="indefinite" />
        </circle>
        {/* Head */}
        <circle cx="90" cy="36" r="13" className="fill-emerald-500/20 stroke-emerald-600 dark:stroke-emerald-400" strokeWidth="3" />
        {/* Torso */}
        <line x1="90" y1="49" x2="90" y2="108" className="stroke-emerald-600 dark:stroke-emerald-400" strokeWidth="5" strokeLinecap="round" />
        {/* Animated arms rising from sides into prayer */}
        <path
          d="M90 62 L62 84 L90 78"
          className="fill-none stroke-emerald-600 dark:stroke-emerald-400"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <animate
            attributeName="d"
            values="M90 62 L68 92 L62 114;M90 62 L64 78 L90 76;M90 62 L64 78 L90 76;M90 62 L68 92 L62 114"
            dur="5s"
            repeatCount="indefinite"
          />
        </path>
        <path
          d="M90 62 L118 84 L90 78"
          className="fill-none stroke-emerald-600 dark:stroke-emerald-400"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <animate
            attributeName="d"
            values="M90 62 L112 92 L118 114;M90 62 L116 78 L90 76;M90 62 L116 78 L90 76;M90 62 L112 92 L118 114"
            dur="5s"
            repeatCount="indefinite"
          />
        </path>
        {/* Standing straight leg */}
        <line x1="90" y1="108" x2="86" y2="178" className="stroke-emerald-600 dark:stroke-emerald-400" strokeWidth="5" strokeLinecap="round" />
        {/* Animated lifting leg into Tree Pose */}
        <path
          d="M90 108 L128 128 L89 144"
          className="fill-none stroke-amber-500"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <animate
            attributeName="d"
            values="M90 108 L98 144 L98 178;M90 108 L130 126 L90 144;M90 108 L130 126 L90 144;M90 108 L98 144 L98 178"
            dur="5s"
            repeatCount="indefinite"
          />
        </path>
        {/* Knee highlight */}
        <circle cx="130" cy="126" r="4.5" className="fill-amber-500">
          <animate attributeName="cx" values="98;130;130;98" dur="5s" repeatCount="indefinite" />
          <animate attributeName="cy" values="144;126;126;144" dur="5s" repeatCount="indefinite" />
        </circle>
        <text x="134" y="128" className="fill-amber-600 dark:fill-amber-400 text-[9px] font-semibold">
          knee out
        </text>
      </svg>
    );
  }

  if (activityKey === "arm_raises") {
    return (
      <svg viewBox="0 0 180 200" className="w-full h-full" aria-label="Overhead Arm Raises guide">
        <ellipse cx="90" cy="182" rx="56" ry="7" className="fill-cyan-500/15" />
        <line
          x1="90"
          y1="16"
          x2="90"
          y2="180"
          strokeDasharray="4 4"
          className="stroke-cyan-500/35"
          strokeWidth="1.5"
        />
        {/* Head */}
        <circle cx="90" cy="48" r="13" className="fill-cyan-500/20 stroke-cyan-600 dark:stroke-cyan-400" strokeWidth="3" />
        {/* Torso */}
        <line x1="90" y1="61" x2="90" y2="116" className="stroke-cyan-600 dark:stroke-cyan-400" strokeWidth="5" strokeLinecap="round" />
        {/* Shoulders */}
        <line x1="68" y1="70" x2="112" y2="70" className="stroke-cyan-600 dark:stroke-cyan-400" strokeWidth="4.5" strokeLinecap="round" />
        {/* Left arm rotating naturally from shoulder */}
        <g transform="translate(68 70)">
          <g>
            <animateTransform
              attributeName="transform"
              type="rotate"
              values="10;155;155;10"
              dur="4s"
              repeatCount="indefinite"
            />
            <line x1="0" y1="0" x2="0" y2="48" className="stroke-emerald-500" strokeWidth="5" strokeLinecap="round" />
            <circle cx="0" cy="48" r="4" className="fill-emerald-500" />
          </g>
        </g>
        {/* Right arm rotating naturally from shoulder */}
        <g transform="translate(112 70)">
          <g>
            <animateTransform
              attributeName="transform"
              type="rotate"
              values="-10;-155;-155;-10"
              dur="4s"
              repeatCount="indefinite"
            />
            <line x1="0" y1="0" x2="0" y2="48" className="stroke-emerald-500" strokeWidth="5" strokeLinecap="round" />
            <circle cx="0" cy="48" r="4" className="fill-emerald-500" />
          </g>
        </g>
        {/* Straight legs */}
        <line x1="84" y1="116" x2="80" y2="178" className="stroke-cyan-600 dark:stroke-cyan-400" strokeWidth="5" strokeLinecap="round" />
        <line x1="96" y1="116" x2="100" y2="178" className="stroke-cyan-600 dark:stroke-cyan-400" strokeWidth="5" strokeLinecap="round" />
        <text x="12" y="34" className="fill-emerald-600 dark:fill-emerald-400 text-[9px] font-semibold">
          ↑ lift slowly
        </text>
      </svg>
    );
  }

  if (activityKey === "virabhadrasana") {
    return (
      <svg viewBox="0 0 180 200" className="w-full h-full" aria-label="Warrior II guide">
        <ellipse cx="90" cy="182" rx="68" ry="7" className="fill-amber-500/15" />
        <line x1="90" y1="24" x2="90" y2="178" strokeDasharray="4 4" className="stroke-emerald-500/40" strokeWidth="1.5" />
        <g>
          <animateTransform attributeName="transform" type="translate" values="0 0;0 -3;0 0" dur="4s" repeatCount="indefinite" />
          <circle cx="90" cy="48" r="12" className="fill-amber-500/20 stroke-amber-600 dark:stroke-amber-400" strokeWidth="3" />
          <line x1="90" y1="60" x2="90" y2="112" className="stroke-amber-600 dark:stroke-amber-400" strokeWidth="5" strokeLinecap="round" />
          <line x1="28" y1="74" x2="152" y2="74" className="stroke-emerald-500" strokeWidth="5" strokeLinecap="round" />
        </g>
        <path d="M90 112 L58 134 L54 178" className="fill-none stroke-amber-600 dark:stroke-amber-400" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="90" y1="112" x2="136" y2="178" className="stroke-amber-600 dark:stroke-amber-400" strokeWidth="5" strokeLinecap="round" />
        <text x="112" y="66" className="fill-emerald-600 dark:fill-emerald-400 text-[9px] font-semibold">arms wide</text>
      </svg>
    );
  }

  if (activityKey === "bhujangasana") {
    return (
      <svg viewBox="0 0 180 200" className="w-full h-full" aria-label="Cobra Pose guide">
        <line x1="20" y1="160" x2="160" y2="160" className="stroke-emerald-500/30" strokeWidth="4" strokeLinecap="round" />
        <path d="M36 154 L106 154 Q124 148 130 112" className="fill-none stroke-emerald-600 dark:stroke-emerald-400" strokeWidth="6" strokeLinecap="round">
          <animate attributeName="d" values="M36 154 L106 154 Q126 152 138 142;M36 154 L106 154 Q122 142 130 100;M36 154 L106 154 Q122 142 130 100;M36 154 L106 154 Q126 152 138 142" dur="4.5s" repeatCount="indefinite" />
        </path>
        <circle cx="132" cy="86" r="11" className="fill-emerald-500/20 stroke-emerald-600 dark:stroke-emerald-400" strokeWidth="3">
          <animate attributeName="cy" values="130;86;86;130" dur="4.5s" repeatCount="indefinite" />
        </circle>
        <line x1="126" y1="122" x2="128" y2="156" className="stroke-amber-500" strokeWidth="4" strokeLinecap="round" />
        <text x="58" y="82" className="fill-emerald-600 dark:fill-emerald-400 text-[9px] font-semibold">lift chest gently</text>
      </svg>
    );
  }

  if (activityKey === "balasana") {
    return (
      <svg viewBox="0 0 180 200" className="w-full h-full" aria-label="Child's Pose guide">
        <line x1="20" y1="160" x2="160" y2="160" className="stroke-indigo-500/30" strokeWidth="4" strokeLinecap="round" />
        <circle cx="90" cy="116" r="34" className="fill-indigo-500/10">
          <animate attributeName="r" values="26;40;26" dur="5s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.25;0.65;0.25" dur="5s" repeatCount="indefinite" />
        </circle>
        <path d="M52 154 Q70 116 108 134 L148 154" className="fill-none stroke-indigo-600 dark:stroke-indigo-400" strokeWidth="6" strokeLinecap="round" />
        <circle cx="116" cy="144" r="10" className="fill-indigo-500/20 stroke-indigo-600 dark:stroke-indigo-400" strokeWidth="3" />
        <text x="64" y="182" className="fill-indigo-600 dark:fill-indigo-400 text-[9px] font-semibold">rest &amp; breathe</text>
      </svg>
    );
  }

  if (activityKey === "surya_namaskar") {
    return (
      <svg viewBox="0 0 180 200" className="w-full h-full" aria-label="Surya Namaskar Sun Salutation guide">
        {/* Glowing rising sun */}
        <circle cx="90" cy="64" r="28" className="fill-amber-400/25 stroke-amber-500/60" strokeWidth="2">
          <animate attributeName="r" values="22;34;22" dur="4s" repeatCount="indefinite" />
        </circle>
        <ellipse cx="90" cy="180" rx="58" ry="7" className="fill-amber-500/15" />
        {/* Animated figure flowing from salute -> raised arms -> fold */}
        <circle cx="90" cy="54" r="11" className="fill-amber-500/20 stroke-amber-600 dark:stroke-amber-400" strokeWidth="3">
          <animate attributeName="cy" values="54;44;118;54" dur="6s" repeatCount="indefinite" />
          <animate attributeName="cx" values="90;90;112;90" dur="6s" repeatCount="indefinite" />
        </circle>
        <path d="M90 65 L90 116" className="fill-none stroke-amber-600 dark:stroke-amber-400" strokeWidth="5" strokeLinecap="round">
          <animate attributeName="d" values="M90 65 L90 116;M90 55 L90 112;M108 124 L82 114;M90 65 L90 116" dur="6s" repeatCount="indefinite" />
        </path>
        <path d="M90 74 L68 58" className="fill-none stroke-emerald-500" strokeWidth="4.5" strokeLinecap="round">
          <animate attributeName="d" values="M90 74 L90 88;M90 66 L76 22;M108 124 L112 176;M90 74 L90 88" dur="6s" repeatCount="indefinite" />
        </path>
        <path d="M90 74 L112 58" className="fill-none stroke-emerald-500" strokeWidth="4.5" strokeLinecap="round">
          <animate attributeName="d" values="M90 74 L90 88;M90 66 L104 22;M108 124 L120 176;M90 74 L90 88" dur="6s" repeatCount="indefinite" />
        </path>
        <line x1="86" y1="116" x2="82" y2="178" className="stroke-amber-600 dark:stroke-amber-400" strokeWidth="5" strokeLinecap="round" />
        <line x1="94" y1="116" x2="98" y2="178" className="stroke-amber-600 dark:stroke-amber-400" strokeWidth="5" strokeLinecap="round" />
        <text x="48" y="194" className="fill-amber-600 dark:fill-amber-400 text-[9px] font-semibold">12-step sun flow</text>
      </svg>
    );
  }

  if (
    activityKey === "sukhasana_meditation" ||
    activityKey === "anulom_vilom" ||
    activityKey === "bhramari" ||
    activityKey === "box_breathing"
  ) {
    const label =
      activityKey === "anulom_vilom"
        ? "left ↔ right breath"
        : activityKey === "bhramari"
        ? "soft hum exhale"
        : activityKey === "box_breathing"
        ? "4s · 4s · 4s · 4s"
        : "breathe slowly";
    return (
      <svg viewBox="0 0 180 200" className="w-full h-full" aria-label={`${label} breathing guide`}>
        {/* Expanding breathing ring */}
        {activityKey === "box_breathing" ? (
          <rect x="44" y="44" width="92" height="92" rx="14" className="fill-cyan-500/10 stroke-cyan-500/50" strokeWidth="2.5">
            <animate attributeName="stroke-dasharray" values="0,400;368,0;0,400" dur="8s" repeatCount="indefinite" />
          </rect>
        ) : (
          <circle cx="90" cy="100" r="56" className="fill-indigo-500/10 stroke-indigo-400/50" strokeWidth="2">
            <animate attributeName="r" values="42;66;42" dur="5s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.3;0.85;0.3" dur="5s" repeatCount="indefinite" />
          </circle>
        )}
        <ellipse cx="90" cy="166" rx="60" ry="9" className="fill-indigo-500/15" />
        <g>
          <animateTransform attributeName="transform" type="translate" values="0 0;0 -4;0 0" dur="5s" repeatCount="indefinite" />
          <circle cx="90" cy="56" r="14" className="fill-indigo-500/20 stroke-indigo-600 dark:stroke-indigo-400" strokeWidth="3" />
          <line x1="90" y1="70" x2="90" y2="132" className="stroke-indigo-600 dark:stroke-indigo-400" strokeWidth="6" strokeLinecap="round" />
          <path d="M90 84 L58 112 L48 140" className="fill-none stroke-indigo-600 dark:stroke-indigo-400" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path
            d={activityKey === "anulom_vilom" ? "M90 84 L112 72 L96 58" : activityKey === "bhramari" ? "M90 84 L116 68 L104 56" : "M90 84 L122 112 L132 140"}
            className="fill-none stroke-indigo-600 dark:stroke-indigo-400"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        <path d="M90 132 Q50 138 42 158 Q70 166 112 154" className="fill-none stroke-indigo-600 dark:stroke-indigo-400" strokeWidth="5.5" strokeLinecap="round" />
        <path d="M90 132 Q130 138 138 158 Q110 166 68 154" className="fill-none stroke-indigo-500 dark:stroke-indigo-300" strokeWidth="5.5" strokeLinecap="round" />
        <text x="52" y="185" className="fill-indigo-600 dark:fill-indigo-400 text-[9px] font-semibold">
          {label}
        </text>
      </svg>
    );
  }

  // Default: Traditional Tadasana (arms overhead + lift onto tippy toes)
  return (
    <svg viewBox="0 0 180 200" className="w-full h-full" aria-label="Tadasana Palm Tree Pose guide">
      <ellipse cx="90" cy="182" rx="56" ry="7" className="fill-emerald-500/15" />
      {/* Expanding breathing aura */}
      <circle cx="90" cy="86" r="34" className="fill-emerald-500/10">
        <animate attributeName="r" values="24;40;24" dur="4.5s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.25;0.65;0.25" dur="4.5s" repeatCount="indefinite" />
      </circle>
      {/* Pulsing posture alignment centerline */}
      <line
        x1="90"
        y1="14"
        x2="90"
        y2="180"
        strokeDasharray="4 4"
        className="stroke-emerald-500"
        strokeWidth="2"
      >
        <animate attributeName="opacity" values="0.35;0.95;0.35" dur="3s" repeatCount="indefinite" />
      </line>
      {/* Whole body gently rises onto tippy toes */}
      <g>
        <animateTransform
          attributeName="transform"
          type="translate"
          values="0 0;0 -12;0 -12;0 0"
          dur="4.8s"
          repeatCount="indefinite"
        />
        {/* Head */}
        <circle cx="90" cy="48" r="12" className="fill-emerald-500/20 stroke-emerald-600 dark:stroke-emerald-400" strokeWidth="3" />
        {/* Shoulders */}
        <line x1="70" y1="68" x2="110" y2="68" className="stroke-emerald-600 dark:stroke-emerald-400" strokeWidth="4.5" strokeLinecap="round" />
        {/* Spine */}
        <line x1="90" y1="60" x2="90" y2="116" className="stroke-emerald-600 dark:stroke-emerald-400" strokeWidth="5" strokeLinecap="round" />
        {/* Arms raising straight overhead */}
        <g transform="translate(70 68)">
          <g>
            <animateTransform
              attributeName="transform"
              type="rotate"
              values="10;166;166;10"
              dur="4.8s"
              repeatCount="indefinite"
            />
            <line x1="0" y1="0" x2="0" y2="42" className="stroke-emerald-500" strokeWidth="4.5" strokeLinecap="round" />
          </g>
        </g>
        <g transform="translate(110 68)">
          <g>
            <animateTransform
              attributeName="transform"
              type="rotate"
              values="-10;-166;-166;-10"
              dur="4.8s"
              repeatCount="indefinite"
            />
            <line x1="0" y1="0" x2="0" y2="42" className="stroke-emerald-500" strokeWidth="4.5" strokeLinecap="round" />
          </g>
        </g>
        {/* Straight legs lifting onto toes */}
        <line x1="83" y1="116" x2="82" y2="178" className="stroke-emerald-600 dark:stroke-emerald-400" strokeWidth="5" strokeLinecap="round" />
        <line x1="97" y1="116" x2="98" y2="178" className="stroke-emerald-600 dark:stroke-emerald-400" strokeWidth="5" strokeLinecap="round" />
      </g>
      {/* Grounded toes indicator */}
      <circle cx="82" cy="179" r="3" className="fill-amber-500" />
      <circle cx="98" cy="179" r="3" className="fill-amber-500" />
      <text x="114" y="34" className="fill-emerald-600 dark:fill-emerald-400 text-[9px] font-semibold">
        arms up
      </text>
      <text x="110" y="176" className="fill-amber-600 dark:fill-amber-400 text-[9px] font-semibold">
        on toes
      </text>
    </svg>
  );
}

export function AsanaVisualGuide({ activityKey, compact = false }: AsanaVisualGuideProps) {
  const meta = useMemo(
    () => POSE_STEPS[activityKey] || POSE_STEPS.tadasana,
    [activityKey]
  );

  return (
    <div
      className={`rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 ${
        compact ? "p-3" : "p-4"
      }`}
    >
      <div className="flex items-center justify-between mb-2">
        <div>
          <div className="font-semibold text-sm leading-tight">{meta.title}</div>
          <div className="text-[11px] text-muted-foreground">{meta.sanskrit}</div>
        </div>
        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
          Pose Guide
        </span>
      </div>

      <div className={compact ? "h-36 w-full" : "h-44 w-full"}>
        <PoseSVG activityKey={activityKey} />
      </div>

      <ul className="mt-2 space-y-1 text-[11px] text-muted-foreground">
        {meta.cues.map((cue) => (
          <li key={cue} className="flex items-start gap-1.5">
            <span className="text-emerald-600 font-bold">•</span>
            <span>{cue}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
