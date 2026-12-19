-- Isolated Home Recovery / Yoga / Meditation / Asana Tracking Module
-- Purely additive: does not alter any existing tables.

CREATE TABLE IF NOT EXISTS public.exercise_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id TEXT NOT NULL,
    doctor_id TEXT,
    exercise_key TEXT NOT NULL,
    exercise_name TEXT NOT NULL,
    activity_type TEXT NOT NULL CHECK (activity_type IN ('asana', 'exercise', 'meditation')),
    target_sets INTEGER DEFAULT 1,
    target_reps INTEGER,
    target_duration_sec INTEGER NOT NULL DEFAULT 30,
    expected_equipment TEXT DEFAULT 'Yoga mat',
    frequency_per_week INTEGER NOT NULL DEFAULT 5,
    start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    end_date DATE,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.exercise_session_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id UUID REFERENCES public.exercise_plans(id) ON DELETE SET NULL,
    patient_id TEXT NOT NULL,
    exercise_key TEXT NOT NULL,
    exercise_name TEXT NOT NULL,
    activity_type TEXT NOT NULL CHECK (activity_type IN ('asana', 'exercise', 'meditation')),
    scheduled_for DATE NOT NULL,
    performed_at TIMESTAMPTZ,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    status TEXT NOT NULL CHECK (
        status IN ('completed', 'partial', 'skipped', 'stopped_discomfort', 'unlogged_gap')
    ),
    completion_pct INTEGER NOT NULL DEFAULT 0 CHECK (completion_pct BETWEEN 0 AND 100),
    actual_sets INTEGER,
    actual_reps INTEGER,
    actual_duration_sec INTEGER,
    form_score INTEGER CHECK (form_score IS NULL OR form_score BETWEEN 0 AND 100),
    camera_confidence INTEGER CHECK (camera_confidence IS NULL OR camera_confidence BETWEEN 0 AND 100),
    equipment_used TEXT,
    equipment_modified BOOLEAN NOT NULL DEFAULT FALSE,
    modification_note TEXT,
    skip_reason TEXT,
    discomfort_level INTEGER CHECK (discomfort_level IS NULL OR discomfort_level BETWEEN 0 AND 10),
    discomfort_location TEXT,
    discomfort_note TEXT,
    source TEXT NOT NULL DEFAULT 'manual' CHECK (
        source IN ('cv_camera', 'manual', 'backfill', 'clinician_edit')
    ),
    supersedes_log_id UUID REFERENCES public.exercise_session_logs(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_exercise_plans_patient
    ON public.exercise_plans(patient_id, active);

CREATE INDEX IF NOT EXISTS idx_exercise_logs_patient_date
    ON public.exercise_session_logs(patient_id, scheduled_for DESC);

CREATE INDEX IF NOT EXISTS idx_exercise_logs_status
    ON public.exercise_session_logs(patient_id, status);

ALTER TABLE public.exercise_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exercise_session_logs ENABLE ROW LEVEL SECURITY;

-- Patients manage their own exercise logs; clinicians with consent can view/assign.
CREATE POLICY IF NOT EXISTS "Patients read own exercise plans"
    ON public.exercise_plans FOR SELECT
    USING (auth.uid()::text = patient_id OR auth.role() = 'service_role');

CREATE POLICY IF NOT EXISTS "Patients read own exercise logs"
    ON public.exercise_session_logs FOR SELECT
    USING (auth.uid()::text = patient_id OR auth.role() = 'service_role');

CREATE POLICY IF NOT EXISTS "Patients insert own exercise logs"
    ON public.exercise_session_logs FOR INSERT
    WITH CHECK (auth.uid()::text = patient_id OR auth.role() = 'service_role');

CREATE POLICY IF NOT EXISTS "Service role full access rehab plans"
    ON public.exercise_plans FOR ALL
    USING (auth.role() = 'service_role')
    WITH CHECK (auth.role() = 'service_role');

CREATE POLICY IF NOT EXISTS "Service role full access rehab logs"
    ON public.exercise_session_logs FOR ALL
    USING (auth.role() = 'service_role')
    WITH CHECK (auth.role() = 'service_role');
