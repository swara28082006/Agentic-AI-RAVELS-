import { API_BASE_URL } from "@/lib/api";

export type ActivityType = "asana" | "exercise" | "meditation";
export type SessionStatus =
  | "completed"
  | "partial"
  | "skipped"
  | "stopped_discomfort"
  | "unlogged_gap";
export type LogSource = "cv_camera" | "manual" | "backfill" | "clinician_edit";

export interface RehabPlan {
  id: string;
  patient_id: string;
  exercise_key: string;
  exercise_name: string;
  activity_type: ActivityType;
  target_sets: number;
  target_reps: number | null;
  target_duration_sec: number;
  expected_equipment: string;
  frequency_per_week: number;
  active: boolean;
  notes?: string;
}

export interface RehabTimelineRow {
  date: string;
  plan_id?: string;
  exercise_key: string;
  exercise_name: string;
  activity_type: ActivityType;
  target_duration_sec: number;
  target_reps?: number | null;
  expected_equipment: string;
  status: SessionStatus;
  completion_pct: number;
  actual_duration_sec?: number | null;
  actual_reps?: number | null;
  form_score?: number | null;
  camera_confidence?: number | null;
  equipment_used?: string | null;
  equipment_modified: boolean;
  modification_note?: string | null;
  skip_reason?: string | null;
  discomfort_level?: number | null;
  discomfort_location?: string | null;
  discomfort_note?: string | null;
  source?: LogSource | null;
  performed_at?: string | null;
  recorded_at?: string | null;
  is_late_log: boolean;
  logged_delay_days: number;
  log_id?: string;
}

export interface ReminderDecision {
  exercise_key: string;
  exercise_name: string;
  action:
    | "pause_and_notify_clinician"
    | "cancel_reminder_backfilled"
    | "gentle_gap_checkin"
    | "light_nudge_no_alarm"
    | "keep_normal_schedule";
  send_reminder: boolean;
  reason: string;
}

export interface DiscomfortAlert {
  log_id?: string;
  exercise_key: string;
  exercise_name: string;
  scheduled_for: string;
  discomfort_level?: number | null;
  discomfort_location?: string | null;
  discomfort_note?: string | null;
}

export interface RehabTimeline {
  patient_id: string;
  window_days: number;
  date_from: string;
  date_to: string;
  plans: RehabPlan[];
  counts: {
    completed: number;
    partial: number;
    skipped: number;
    stopped_discomfort: number;
    unlogged_gap: number;
    late_logs: number;
    modified_equipment: number;
    cv_confirmed: number;
  };
  total_scheduled: number;
  engaged_sessions: number;
  completion_rate_pct: number;
  discomfort_alerts: DiscomfortAlert[];
  rows: RehabTimelineRow[];
  reminder_decisions: ReminderDecision[];
  storage_mode?: "supabase" | "memory_demo";
  updated_at: string;
}

export interface CreatePlanPayload {
  patient_id: string;
  exercise_key: string;
  exercise_name: string;
  activity_type: ActivityType;
  target_sets?: number;
  target_reps?: number | null;
  target_duration_sec?: number;
  expected_equipment?: string;
  frequency_per_week?: number;
  notes?: string;
}

export interface LogSessionPayload {
  patient_id: string;
  exercise_key: string;
  exercise_name: string;
  activity_type: ActivityType;
  scheduled_for?: string;
  performed_at?: string;
  status: SessionStatus;
  completion_pct: number;
  actual_sets?: number;
  actual_reps?: number | null;
  actual_duration_sec?: number | null;
  form_score?: number | null;
  camera_confidence?: number | null;
  equipment_used?: string | null;
  equipment_modified?: boolean;
  modification_note?: string | null;
  skip_reason?: string | null;
  discomfort_level?: number | null;
  discomfort_location?: string | null;
  discomfort_note?: string | null;
  source: LogSource;
  supersedes_log_id?: string | null;
}

export interface RehabGuidanceResponse {
  success: boolean;
  activity: string;
  query_type: "form" | "equipment" | "discomfort_safety";
  query_sent: string;
  answer: string;
  sources: string[];
  disclaimer: string;
}

export async function fetchRehabTimeline(
  patientId: string,
  days = 7
): Promise<RehabTimeline> {
  const res = await fetch(
    `${API_BASE_URL}/rehab/timeline/${encodeURIComponent(patientId)}?days=${days}`
  );
  if (!res.ok) throw new Error(`Failed to load rehab timeline (${res.status})`);
  const data = await res.json();
  return data.timeline;
}

export async function submitRehabLog(payload: LogSessionPayload): Promise<{
  success: boolean;
  timeline: RehabTimeline;
}> {
  const res = await fetch(`${API_BASE_URL}/rehab/logs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Failed to save rehab log (${res.status})`);
  return res.json();
}

export async function fetchRehabGuidance(params: {
  activity: string;
  query_type: "form" | "equipment" | "discomfort_safety";
  equipment?: string;
}): Promise<RehabGuidanceResponse> {
  const res = await fetch(`${API_BASE_URL}/rehab/guidance`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Olostep guidance failed (${res.status})`);
  }
  return res.json();
}

export async function createRehabPlan(payload: CreatePlanPayload): Promise<{
  success: boolean;
  storage_mode?: string;
  plan: RehabPlan;
}> {
  const res = await fetch(`${API_BASE_URL}/rehab/plans`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Failed to create plan (${res.status})`);
  return res.json();
}

export async function resetRehabDemo(patientId: string): Promise<RehabTimeline> {
  const res = await fetch(
    `${API_BASE_URL}/rehab/demo/reset/${encodeURIComponent(patientId)}`,
    { method: "POST" }
  );
  if (!res.ok) throw new Error(`Reset failed (${res.status})`);
  const data = await res.json();
  return data.timeline;
}
