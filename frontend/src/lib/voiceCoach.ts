/**
 * voiceCoach.ts — Calm, slow, soft female multilingual voice coach using the
 * browser Web Speech API. Supports English, Hindi, Marathi, and Spanish.
 */

export type CoachLanguage = "en" | "hi" | "mr" | "es";

export const COACH_LANGUAGES: Array<{ code: CoachLanguage; label: string; bcp47: string }> = [
  { code: "en", label: "English", bcp47: "en-IN" },
  { code: "hi", label: "हिन्दी (Hindi)", bcp47: "hi-IN" },
  { code: "mr", label: "मराठी (Marathi)", bcp47: "mr-IN" },
  { code: "es", label: "Español (Spanish)", bcp47: "es-ES" },
];

const FEMALE_VOICE_HINTS: Record<CoachLanguage, string[]> = {
  en: [
    "aria",
    "jenny",
    "neerja",
    "samantha",
    "google uk english female",
    "zira",
    "hazel",
    "karen",
    "natural",
    "neural",
  ],
  hi: ["swara", "kalpana", "heera", "google हिन्दी", "hindi"],
  mr: ["aarohi", "manohar", "marathi", "swara", "kalpana", "hindi"],
  es: ["elvira", "paloma", "monica", "paulina", "sabina", "google español", "natural"],
};

const BREATH_PHRASES: Record<
  CoachLanguage,
  {
    box: string[];
    anulom: string[];
    bhramari: string[];
    general: string[];
  }
> = {
  en: {
    box: [
      "Inhale slowly through your nose... two, three, four.",
      "Hold softly... relax your shoulders.",
      "Exhale slowly... two, three, four.",
      "Pause gently... keep your spine tall.",
    ],
    anulom: [
      "Inhale softly through the left nostril.",
      "Pause gently... keep your back tall.",
      "Exhale slowly through the right nostril.",
      "Now inhale softly through the right nostril.",
    ],
    bhramari: [
      "Take a slow, deep breath in.",
      "Keep your neck long and shoulders soft.",
      "Exhale slowly with a gentle humming sound.",
    ],
    general: [
      "Breathe in slowly... lift your chest gently.",
      "Keep your spine tall, and shoulders relaxed.",
      "Breathe out slowly... soften your neck and jaw.",
    ],
  },
  hi: {
    box: [
      "धीरे से नाक से सांस अंदर लें... दो, तीन, चार।",
      "आराम से रोकें... कंधों को ढीला रखें।",
      "धीरे से सांस बाहर छोड़ें... दो, तीन, चार।",
      "शांत रहें... रीढ़ की हड्डी सीधी रखें।",
    ],
    anulom: [
      "बाईं नासिका से धीरे-धीरे सांस अंदर लें।",
      "पीठ सीधी रखें और थोड़ा रुकें।",
      "दाईं नासिका से धीरे से सांस बाहर छोड़ें।",
      "अब दाईं नासिका से शांत सांस अंदर लें।",
    ],
    bhramari: [
      "धीरे-धीरे गहरी सांस अंदर लें।",
      "गर्दन और कंधों को बिल्कुल शांत रखें।",
      "हल्की गुनगुनाहट के साथ धीरे से सांस छोड़ें।",
    ],
    general: [
      "धीरे से सांस अंदर लें और सीना हल्का उठाएं।",
      "रीढ़ की हड्डी सीधी रखें और कंधे आराम से छोड़ दें।",
      "धीरे से सांस बाहर छोड़ें... शांत रहें।",
    ],
  },
  mr: {
    box: [
      "हळूच नाकातून श्वास आत घ्या... दोन, तीन, चार.",
      "शांतपणे थांबा... खांदे सैल सोडा.",
      "हळूच श्वास बाहेर सोडा... दोन, तीन, चार.",
      "पाठ ताठ ठेवा आणि शांत राहा.",
    ],
    anulom: [
      "डाव्या नाकपुडीने हळूच श्वास आत घ्या.",
      "पाठ सरळ ठेवून थोडा वेळ थांबा.",
      "उजव्या नाकपुडीने हळूच श्वास बाहेर सोडा.",
      "आता उजव्या नाकपुडीने शांत श्वास घ्या.",
    ],
    bhramari: [
      "हळूच दीर्घ श्वास आत घ्या.",
      "मान आणि खांदे सैल ठेवा.",
      "हलक्या गुंजनासह हळूच श्वास सोडा.",
    ],
    general: [
      "हळूच श्वास आत घ्या.",
      "पाठ ताठ ठेवा आणि खांदे सैल सोडा.",
      "हळूच श्वास बाहेर सोडा... शांत राहा.",
    ],
  },
  es: {
    box: [
      "Inhala lentamente por la nariz... dos, tres, cuatro.",
      "Mantén suavemente... relaja los hombros.",
      "Exhala lentamente... dos, tres, cuatro.",
      "Pausa con calma... mantén la espalda recta.",
    ],
    anulom: [
      "Inhala suavemente por la fosa nasal izquierda.",
      "Mantén la espalda alta con calma.",
      "Exhala despacio por la fosa nasal derecha.",
      "Ahora inhala suavemente por la derecha.",
    ],
    bhramari: [
      "Toma una respiración lenta y profunda.",
      "Relaja el cuello y los hombros.",
      "Exhala suavemente con un ligero zumbido.",
    ],
    general: [
      "Inhala lentamente... eleva el pecho con suavidad.",
      "Mantén la espalda recta y los hombros relajados.",
      "Exhala despacio... suelta la tensión.",
    ],
  },
};

const SYSTEM_PHRASES: Record<
  CoachLanguage,
  {
    armsUp: string;
    armsDown: string;
    treeHold: string;
    treeGuide: string;
    tadasanaHold: string;
    tadasanaArms: string;
    warriorHold: string;
    cobraHold: string;
    stepBack: string;
    straightBack: string;
    levelShoulders: string;
    chestUp: string;
    headUp: string;
    complete: string;
    starting: (name: string) => string;
    restNext: (name: string) => string;
  }
> = {
  en: {
    armsUp: "Slowly move your hands up.",
    armsDown: "Great. Slowly lower your hands.",
    treeHold: "Hold steady, knees out, keep your back straight and breathe.",
    treeGuide: "Stand on one straight leg and open the other knee out.",
    tadasanaHold: "Hold tall, arms up, lift onto your toes, and breathe.",
    tadasanaArms: "Slowly raise both arms straight overhead.",
    warriorHold: "Hold strong Warrior Two, arms wide, back straight, and breathe.",
    cobraHold: "Gentle Cobra lift. Relax your shoulders and breathe steadily.",
    stepBack: "Step back slowly so your full body is visible.",
    straightBack: "Gently straighten your back.",
    levelShoulders: "Keep both shoulders level and relaxed.",
    chestUp: "Lift your chest gently and avoid slouching.",
    headUp: "Keep your head up and neck tall.",
    complete: "Well done. Your session is complete. Relax and breathe.",
    starting: (name) => `Starting ${name}. Relax and breathe.`,
    restNext: (name) => `Well done. Rest five seconds. Next is ${name}.`,
  },
  hi: {
    armsUp: "धीरे-धीरे दोनों हाथ ऊपर उठाएं।",
    armsDown: "बहुत अच्छा। धीरे से हाथ नीचे लाएं।",
    treeHold: "संतुलन बनाए रखें, घुटना बाहर, पीठ सीधी और सांस शांत।",
    treeGuide: "एक सीधे पैर पर खड़े हों और दूसरा घुटना बाहर खोलें।",
    tadasanaHold: "हाथ ऊपर, पंजों पर हल्का उठें और धीरे सांस लें।",
    tadasanaArms: "धीरे-धीरे दोनों हाथ सीधे सिर के ऊपर उठाएं।",
    warriorHold: "दोनों हाथ फैलाएं, पीठ सीधी रखें और शांत सांस लें।",
    cobraHold: "छाती हल्की ऊपर उठाएं, कंधे ढीले रखें और सांस लें।",
    stepBack: "कृपया थोड़ा पीछे हटें ताकि पूरा शरीर दिखे।",
    straightBack: "धीरे से अपनी पीठ सीधी करें।",
    levelShoulders: "दोनों कंधे बराबर और ढीले रखें।",
    chestUp: "सीना हल्का ऊपर रखें, झुकें नहीं।",
    headUp: "सिर सीधा रखें और गर्दन लंबी रखें।",
    complete: "शाबाश। आपका सत्र पूरा हो गया। आराम से सांस लें।",
    starting: (name) => `${name} शुरू हो रहा है। शांत रहें।`,
    restNext: (name) => `बहुत अच्छा। पाँच सेकंड आराम करें। अगला अभ्यास ${name} है।`,
  },
  mr: {
    armsUp: "हळूच दोन्ही हात वर उचला.",
    armsDown: "खूप छान. हळूच हात खाली आणा.",
    treeHold: "संतुलन ठेवा, गुडघा बाहेर, पाठ ताठ आणि शांत श्वास.",
    treeGuide: "एका सरळ पायावर उभे राहा आणि दुसरा गुडघा बाहेर ठेवा.",
    tadasanaHold: "हात वर, बोटांवर हळूच उभे राहा आणि श्वास घ्या.",
    tadasanaArms: "हळूच दोन्ही हात डोक्यावरून वर उचला.",
    warriorHold: "दोन्ही हात लांब करा, पाठ सरळ ठेवा आणि श्वास घ्या.",
    cobraHold: "छाती हळूच वर उचला आणि खांदे सैल सोडा.",
    stepBack: "संपूर्ण शरीर दिसण्यासाठी थोडे मागे जा.",
    straightBack: "हळूच आपली पाठ ताठ करा.",
    levelShoulders: "दोन्ही खांदे समांतर आणि सैल ठेवा.",
    chestUp: "छाती हळूच वर ठेवा, वाकू नका.",
    headUp: "मान सरळ आणि डोके वर ठेवा.",
    complete: "शाब्बास. तुमचे सत्र पूर्ण झाले आहे. शांतपणे श्वास घ्या.",
    starting: (name) => `${name} सुरू होत आहे. शांत राहा.`,
    restNext: (name) => `खूप छान. पाच सेकंद विश्रांती घ्या. पुढील अभ्यास ${name}.`,
  },
  es: {
    armsUp: "Levanta los brazos lentamente.",
    armsDown: "Muy bien. Baja los brazos despacio.",
    treeHold: "Mantén el equilibrio, rodilla abierta, espalda recta y respira.",
    treeGuide: "Apóyate en una pierna recta y abre la otra rodilla.",
    tadasanaHold: "Brazos arriba, elévate en puntas de pie y respira despacio.",
    tadasanaArms: "Levanta ambos brazos lentamente sobre tu cabeza.",
    warriorHold: "Brazos abiertos, espalda recta y respira con calma.",
    cobraHold: "Eleva suavemente el pecho, relaja los hombros y respira.",
    stepBack: "Da un paso atrás para que se vea todo tu cuerpo.",
    straightBack: "Endereza tu espalda suavemente.",
    levelShoulders: "Mantén ambos hombros nivelados y relajados.",
    chestUp: "Eleva el pecho con suavidad.",
    headUp: "Mantén la cabeza erguida y el cuello largo.",
    complete: "Excelente. Tu sesión está completa. Relájate y respira.",
    starting: (name) => `Comenzando ${name}. Relájate y respira.`,
    restNext: (name) => `Muy bien. Descansa cinco segundos. Siguiente: ${name}.`,
  },
};

export function getCoachText(lang: CoachLanguage) {
  return SYSTEM_PHRASES[lang] || SYSTEM_PHRASES.en;
}

export class VoiceCoach {
  private enabled = true;
  private language: CoachLanguage = "en";
  private lastSpokenAt = 0;
  private lastMessage = "";
  private breathStep = 0;
  private lastBreathAt = 0;
  private preferredVoice: SpeechSynthesisVoice | null = null;

  constructor() {
    if (this.isSupported()) {
      this.pickSoftFemaleVoice();
      if (typeof window.speechSynthesis.addEventListener === "function") {
        window.speechSynthesis.addEventListener("voiceschanged", () =>
          this.pickSoftFemaleVoice()
        );
      }
    }
  }

  setLanguage(lang: CoachLanguage): boolean {
    this.language = lang;
    this.lastMessage = "";
    this.breathStep = 0;
    this.pickSoftFemaleVoice();
    return this.hasNativeVoiceFor(lang);
  }

  hasNativeVoiceFor(lang: CoachLanguage): boolean {
    if (!this.isSupported()) return false;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return true; // voices may still be loading async
    if (voices.some((v) => v.lang.toLowerCase().startsWith(lang))) return true;
    // Marathi uses Devanagari script — a Hindi (hi-IN) voice reads Marathi aloud cleanly
    if (lang === "mr") {
      return voices.some((v) => v.lang.toLowerCase().startsWith("hi"));
    }
    return false;
  }

  private pickSoftFemaleVoice() {
    try {
      const voices = window.speechSynthesis.getVoices();
      if (!voices.length) {
        this.preferredVoice = null;
        return;
      }
      const langMeta = COACH_LANGUAGES.find((l) => l.code === this.language);
      const targetPrefix = this.language;
      const hints = FEMALE_VOICE_HINTS[this.language] || FEMALE_VOICE_HINTS.en;

      // Only match voices that actually belong to the selected language!
      const matchingVoices = voices.filter((v) =>
        v.lang.toLowerCase().startsWith(targetPrefix)
      );

      for (const keyword of hints) {
        const match = matchingVoices.find((v) => v.name.toLowerCase().includes(keyword));
        if (match) {
          this.preferredVoice = match;
          return;
        }
      }

      if (matchingVoices.length > 0) {
        this.preferredVoice =
          matchingVoices.find(
            (v) => v.lang.toLowerCase() === langMeta?.bcp47.toLowerCase()
          ) || matchingVoices[0];
        return;
      }

      // Marathi shares Devanagari script with Hindi — use a soft Hindi female voice if no mr-IN pack is installed
      if (this.language === "mr") {
        const hindiVoices = voices.filter((v) => v.lang.toLowerCase().startsWith("hi"));
        const softHindi =
          FEMALE_VOICE_HINTS.hi
            .map((k) => hindiVoices.find((v) => v.name.toLowerCase().includes(k)))
            .find(Boolean) || hindiVoices[0];
        if (softHindi) {
          this.preferredVoice = softHindi;
          return;
        }
      }

      // Do NOT force an English voice when user picked Hindi/Marathi/Spanish
      this.preferredVoice = null;
    } catch {
      this.preferredVoice = null;
    }
  }

  isSupported(): boolean {
    return typeof window !== "undefined" && "speechSynthesis" in window;
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) this.stop();
  }

  speak(
    message: string,
    options?: { minGapMs?: number; repeatCooldownMs?: number; priority?: boolean }
  ) {
    if (!this.enabled || !this.isSupported() || !message.trim()) return;
    const now = Date.now();
    const minGapMs = options?.minGapMs ?? 4800;
    const repeatCooldownMs = options?.repeatCooldownMs ?? 9500;
    const cleaned = message.trim();

    if (!options?.priority) {
      if (cleaned === this.lastMessage && now - this.lastSpokenAt < repeatCooldownMs) return;
      if (now - this.lastSpokenAt < minGapMs) return;
      if (window.speechSynthesis.speaking) return;
    }

    try {
      if (options?.priority) {
        window.speechSynthesis.cancel();
      }
      if (!this.preferredVoice) this.pickSoftFemaleVoice();
      const langMeta = COACH_LANGUAGES.find((l) => l.code === this.language);
      const utterance = new SpeechSynthesisUtterance(cleaned);
      if (this.preferredVoice) {
        utterance.voice = this.preferredVoice;
        utterance.lang = this.preferredVoice.lang;
      } else {
        utterance.lang = langMeta?.bcp47 || "en-IN";
      }
      utterance.rate = 0.72; // Extra slow, calm, unhurried pace
      utterance.pitch = 0.98; // Soft, warm female pitch
      utterance.volume = 0.9;
      window.speechSynthesis.speak(utterance);
      this.lastSpokenAt = now;
      this.lastMessage = cleaned;
    } catch {
      // Ignore speech synthesis errors on restricted browsers
    }
  }

  /** Continuous calm breathing + gentle posture cadence in the selected language. */
  maybeCueBreath(intervalMs = 6200, activityKey?: string) {
    if (!this.enabled || !this.isSupported()) return;
    const now = Date.now();
    if (now - this.lastBreathAt < intervalMs) return;
    if (window.speechSynthesis.speaking) return;
    this.lastBreathAt = now;

    const bank = BREATH_PHRASES[this.language] || BREATH_PHRASES.en;
    const phrases =
      activityKey === "box_breathing"
        ? bank.box
        : activityKey === "anulom_vilom"
        ? bank.anulom
        : activityKey === "bhramari"
        ? bank.bhramari
        : bank.general;

    const cue = phrases[this.breathStep % phrases.length];
    this.breathStep += 1;
    this.speak(cue, { minGapMs: 4600, repeatCooldownMs: 5000 });
  }

  stop() {
    if (!this.isSupported()) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

export function buildSpokenCue(
  activityKey: string,
  matched: boolean,
  postureOk: boolean,
  postureIssue: string | undefined,
  phase: "up" | "down" | "neutral" | undefined,
  fallbackFeedback: string,
  language: CoachLanguage = "en"
): string | null {
  const t = getCoachText(language);

  if (!postureOk && postureIssue) {
    const low = postureIssue.toLowerCase();
    if (low.includes("shoulder")) return t.levelShoulders;
    if (low.includes("straighten")) return t.straightBack;
    if (low.includes("chest")) return t.chestUp;
    if (low.includes("head") || low.includes("neck")) return t.headUp;
    return language === "en" ? postureIssue : t.straightBack;
  }

  if (fallbackFeedback.toLowerCase().includes("step back")) {
    return t.stepBack;
  }

  if (activityKey === "arm_raises") {
    if (phase === "down") return t.armsUp;
    if (phase === "up") return t.armsDown;
    return null;
  }

  if (activityKey === "vrikshasana") {
    return matched ? t.treeHold : t.treeGuide;
  }

  if (activityKey === "tadasana") {
    if (matched) return t.tadasanaHold;
    return t.tadasanaArms;
  }

  if (activityKey === "virabhadrasana") {
    return matched ? t.warriorHold : t.straightBack;
  }

  if (activityKey === "bhujangasana") {
    return matched ? t.cobraHold : t.levelShoulders;
  }

  if (
    activityKey === "balasana" ||
    activityKey === "surya_namaskar" ||
    activityKey === "sukhasana_meditation" ||
    activityKey === "anulom_vilom" ||
    activityKey === "bhramari" ||
    activityKey === "box_breathing"
  ) {
    return null; // continuous breathing/flow cues handled smoothly elsewhere
  }

  return matched ? null : fallbackFeedback;
}
