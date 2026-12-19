"""
rehab.py — Isolated FastAPI router for Home Recovery, Camera CV Yoga/Meditation
Session Confirmation, Gap Reconciliation, and Privacy-Safe Olostep Guidance.

All endpoints live cleanly under /rehab/*.
Uses Supabase when available and falls back to an in-memory seeded store so the
shared patient–clinician demo works immediately even before running the SQL migration.
"""
import uuid
from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, List, Literal, Optional

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from agents.rehab_recovery_agent import RehabRecoveryAgent
from resource_load import _get_sb

router = APIRouter(prefix="/rehab", tags=["Home Recovery & CV Rehab"])
agent = RehabRecoveryAgent()

ActivityType = Literal["asana", "exercise", "meditation"]
SessionStatus = Literal["completed", "partial", "skipped", "stopped_discomfort", "unlogged_gap"]
LogSource = Literal["cv_camera", "manual", "backfill", "clinician_edit"]

# ── Seeded in-memory fallback store (keyed by patient_id) ───────────────────
_MEMORY_PLANS: Dict[str, List[Dict[str, Any]]] = {}
_MEMORY_LOGS: Dict[str, List[Dict[str, Any]]] = {}


def _seed_patient(patient_id: str) -> None:
    if patient_id in _MEMORY_PLANS:
        return

    today = date.today()
    now = datetime.now(timezone.utc)

    plans = [
        {
            "id": str(uuid.uuid4()),
            "patient_id": patient_id,
            "exercise_key": "tadasana",
            "exercise_name": "Tadasana (Mountain Pose)",
            "activity_type": "asana",
            "target_sets": 1,
            "target_reps": None,
            "target_duration_sec": 30,
            "expected_equipment": "Yoga mat",
            "frequency_per_week": 7,
            "active": True,
            "notes": "Focus on upright posture and relaxed shoulders.",
        },
        {
            "id": str(uuid.uuid4()),
            "patient_id": patient_id,
            "exercise_key": "vrikshasana",
            "exercise_name": "Vrikshasana (Tree Pose)",
            "activity_type": "asana",
            "target_sets": 1,
            "target_reps": None,
            "target_duration_sec": 25,
            "expected_equipment": "Yoga mat (optional wall support)",
            "frequency_per_week": 5,
            "active": True,
            "notes": "Use wall or chair support if balance feels unsteady.",
        },
        {
            "id": str(uuid.uuid4()),
            "patient_id": patient_id,
            "exercise_key": "arm_raises",
            "exercise_name": "Guided Overhead Arm Raises",
            "activity_type": "exercise",
            "target_sets": 1,
            "target_reps": 8,
            "target_duration_sec": 45,
            "expected_equipment": "Light resistance band",
            "frequency_per_week": 5,
            "active": True,
            "notes": "Controlled slow lift; towel substitute is fine.",
        },
        {
            "id": str(uuid.uuid4()),
            "patient_id": patient_id,
            "exercise_key": "sukhasana_meditation",
            "exercise_name": "Sukhasana Seated Breathing",
            "activity_type": "meditation",
            "target_sets": 1,
            "target_reps": None,
            "target_duration_sec": 60,
            "expected_equipment": "Cushion or chair",
            "frequency_per_week": 7,
            "active": True,
            "notes": "Calm upright posture with slow box breathing.",
        },
    ]

    # Seed realistic 7-day history demonstrating EVERY scenario in PS 1:
    # CV-confirmed complete, partial w/ modified equipment, logged late (backfill),
    # skipped, stopped due to discomfort, and unlogged gap.
    logs = [
        {
            "id": str(uuid.uuid4()),
            "patient_id": patient_id,
            "exercise_key": "tadasana",
            "exercise_name": "Tadasana (Mountain Pose)",
            "activity_type": "asana",
            "scheduled_for": (today - timedelta(days=4)).isoformat(),
            "performed_at": (now - timedelta(days=4)).isoformat(),
            "recorded_at": (now - timedelta(days=4)).isoformat(),
            "status": "completed",
            "completion_pct": 100,
            "actual_duration_sec": 30,
            "form_score": 92,
            "camera_confidence": 94,
            "equipment_used": "Yoga mat",
            "equipment_modified": False,
            "source": "cv_camera",
        },
        {
            "id": str(uuid.uuid4()),
            "patient_id": patient_id,
            "exercise_key": "arm_raises",
            "exercise_name": "Guided Overhead Arm Raises",
            "activity_type": "exercise",
            "scheduled_for": (today - timedelta(days=3)).isoformat(),
            "performed_at": (now - timedelta(days=3)).isoformat(),
            "recorded_at": (now - timedelta(days=3)).isoformat(),
            "status": "partial",
            "completion_pct": 63,
            "actual_reps": 5,
            "actual_duration_sec": 32,
            "form_score": 84,
            "camera_confidence": 89,
            "equipment_used": "Bath towel (no band)",
            "equipment_modified": True,
            "modification_note": "Used folded towel instead of resistance band",
            "source": "cv_camera",
        },
        {
            "id": str(uuid.uuid4()),
            "patient_id": patient_id,
            "exercise_key": "sukhasana_meditation",
            "exercise_name": "Sukhasana Seated Breathing",
            "activity_type": "meditation",
            "scheduled_for": (today - timedelta(days=3)).isoformat(),
            "performed_at": (now - timedelta(days=3)).isoformat(),
            "recorded_at": (now - timedelta(days=1)).isoformat(),  # Logged 2 days late!
            "status": "completed",
            "completion_pct": 100,
            "actual_duration_sec": 60,
            "equipment_used": "Dining chair",
            "equipment_modified": True,
            "modification_note": "Practiced seated on chair off-camera",
            "source": "backfill",
        },
        {
            "id": str(uuid.uuid4()),
            "patient_id": patient_id,
            "exercise_key": "vrikshasana",
            "exercise_name": "Vrikshasana (Tree Pose)",
            "activity_type": "asana",
            "scheduled_for": (today - timedelta(days=2)).isoformat(),
            "performed_at": (now - timedelta(days=2)).isoformat(),
            "recorded_at": (now - timedelta(days=2)).isoformat(),
            "status": "stopped_discomfort",
            "completion_pct": 40,
            "actual_duration_sec": 10,
            "form_score": 76,
            "camera_confidence": 88,
            "equipment_used": "Yoga mat",
            "equipment_modified": False,
            "discomfort_level": 6,
            "discomfort_location": "Right knee",
            "discomfort_note": "Stopped early due to mild ache while balancing on one leg.",
            "source": "cv_camera",
        },
        {
            "id": str(uuid.uuid4()),
            "patient_id": patient_id,
            "exercise_key": "tadasana",
            "exercise_name": "Tadasana (Mountain Pose)",
            "activity_type": "asana",
            "scheduled_for": (today - timedelta(days=1)).isoformat(),
            "performed_at": None,
            "recorded_at": (now - timedelta(days=1)).isoformat(),
            "status": "skipped",
            "completion_pct": 0,
            "skip_reason": "Busy schedule / traveling",
            "source": "manual",
        },
    ]

    _MEMORY_PLANS[patient_id] = plans
    _MEMORY_LOGS[patient_id] = logs


def _get_store(patient_id: str):
    _seed_patient(patient_id)
    return _MEMORY_PLANS[patient_id], _MEMORY_LOGS[patient_id]


def _load_patient_data(patient_id: str):
    """Load from Supabase when migrated; fall back cleanly to seeded demo store."""
    sb = _get_sb()
    if sb is not None:
        try:
            plans_res = (
                sb.table("exercise_plans")
                .select("*")
                .eq("patient_id", patient_id)
                .eq("active", True)
                .execute()
            )
            logs_res = (
                sb.table("exercise_session_logs")
                .select("*")
                .eq("patient_id", patient_id)
                .execute()
            )
            if plans_res.data:
                return plans_res.data, (logs_res.data or []), "supabase"
        except Exception:
            pass
    plans, logs = _get_store(patient_id)
    return plans, logs, "memory_demo"


# ── Pydantic Request Models ──────────────────────────────────────────────────
class CreatePlanRequest(BaseModel):
    patient_id: str
    exercise_key: str
    exercise_name: str
    activity_type: ActivityType = "asana"
    target_sets: int = 1
    target_reps: Optional[int] = None
    target_duration_sec: int = 30
    expected_equipment: str = "Yoga mat"
    frequency_per_week: int = 5
    notes: Optional[str] = None


class LogSessionRequest(BaseModel):
    patient_id: str
    exercise_key: str
    exercise_name: str
    activity_type: ActivityType = "asana"
    scheduled_for: Optional[str] = None  # YYYY-MM-DD (defaults to today)
    performed_at: Optional[str] = None   # ISO timestamp
    status: SessionStatus
    completion_pct: int = Field(default=0, ge=0, le=100)
    actual_sets: Optional[int] = 1
    actual_reps: Optional[int] = None
    actual_duration_sec: Optional[int] = None
    form_score: Optional[int] = Field(default=None, ge=0, le=100)
    camera_confidence: Optional[int] = Field(default=None, ge=0, le=100)
    equipment_used: Optional[str] = None
    equipment_modified: bool = False
    modification_note: Optional[str] = None
    skip_reason: Optional[str] = None
    discomfort_level: Optional[int] = Field(default=None, ge=0, le=10)
    discomfort_location: Optional[str] = None
    discomfort_note: Optional[str] = None
    source: LogSource = "manual"
    supersedes_log_id: Optional[str] = None


class RehabGuidanceRequest(BaseModel):
    activity: str
    query_type: Literal["form", "equipment", "discomfort_safety"] = "form"
    equipment: Optional[str] = None


# ── Endpoints ────────────────────────────────────────────────────────────────
@router.get("/plans/{patient_id}")
async def get_rehab_plans(patient_id: str):
    plans, _, storage_mode = _load_patient_data(patient_id)
    return {
        "success": True,
        "patient_id": patient_id,
        "storage_mode": storage_mode,
        "plans": plans,
    }


@router.post("/plans")
async def create_rehab_plan(req: CreatePlanRequest):
    plans, _ = _get_store(req.patient_id)
    plan = req.model_dump()
    plan["id"] = str(uuid.uuid4())
    plan["active"] = True
    plan["created_at"] = datetime.now(timezone.utc).isoformat()

    storage_mode = "memory_demo"
    sb = _get_sb()
    if sb is not None:
        try:
            inserted = sb.table("exercise_plans").insert(plan).execute()
            if inserted.data:
                plan = inserted.data[0]
                storage_mode = "supabase"
        except Exception:
            pass

    if storage_mode == "memory_demo":
        plans.append(plan)
    return {"success": True, "storage_mode": storage_mode, "plan": plan}


@router.post("/logs")
async def log_rehab_session(req: LogSessionRequest):
    plans, logs, storage_mode = _load_patient_data(req.patient_id)
    now_iso = datetime.now(timezone.utc).isoformat()
    scheduled = req.scheduled_for or date.today().isoformat()

    # Automatically supersede any previous log for the same (exercise, date)
    supersedes_id = req.supersedes_log_id
    if not supersedes_id:
        for existing in reversed(logs):
            if existing.get("exercise_key") == req.exercise_key and str(
                existing.get("scheduled_for")
            )[:10] == scheduled[:10]:
                supersedes_id = existing.get("id")
                break

    entry = req.model_dump()
    entry["id"] = str(uuid.uuid4())
    entry["scheduled_for"] = scheduled[:10]
    entry["recorded_at"] = now_iso
    if not entry.get("performed_at") and req.status in {"completed", "partial", "stopped_discomfort"}:
        entry["performed_at"] = f"{scheduled[:10]}T09:00:00+00:00"
    entry["supersedes_log_id"] = supersedes_id

    if storage_mode == "supabase":
        sb = _get_sb()
        try:
            inserted = sb.table("exercise_session_logs").insert(entry).execute()
            if inserted.data:
                entry = inserted.data[0]
            logs.append(entry)
        except Exception:
            _, mem_logs = _get_store(req.patient_id)
            mem_logs.append(entry)
            plans, logs = _get_store(req.patient_id)
            storage_mode = "memory_demo"
    else:
        logs.append(entry)

    annotated = agent.annotate_log(entry)
    timeline = agent.build_timeline(req.patient_id, plans, logs, days=7)
    timeline["storage_mode"] = storage_mode
    return {
        "success": True,
        "storage_mode": storage_mode,
        "log": annotated,
        "timeline": timeline,
        "reminder_decisions": timeline["reminder_decisions"],
    }


@router.get("/timeline/{patient_id}")
async def get_rehab_timeline(patient_id: str, days: int = Query(default=7, ge=1, le=30)):
    plans, logs, storage_mode = _load_patient_data(patient_id)
    timeline = agent.build_timeline(patient_id, plans, logs, days=days)
    timeline["storage_mode"] = storage_mode
    return {"success": True, "storage_mode": storage_mode, "timeline": timeline}


@router.get("/reminder-decision/{patient_id}")
async def get_reminder_decisions(patient_id: str):
    plans, logs, storage_mode = _load_patient_data(patient_id)
    result = await agent.run(
        "reminders",
        {"action": "reminders", "patient_id": patient_id, "plans": plans, "logs": logs, "days": 7},
    )
    return {
        "success": result.success,
        "storage_mode": storage_mode,
        "data": result.data,
        "message": result.message,
    }


@router.post("/guidance")
async def get_rehab_guidance(req: RehabGuidanceRequest):
    """
    Privacy-safe Olostep lookup for general form cues, equipment substitutes,
    or general discomfort safety guidance. Never accepts personal health records.
    """
    try:
        data = await agent.fetch_safe_guidance(
            activity=req.activity,
            query_type=req.query_type,
            equipment=req.equipment,
        )
        return {"success": True, **data}
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Olostep guidance unavailable: {exc}",
        )


@router.post("/demo/reset/{patient_id}")
async def reset_rehab_demo(patient_id: str):
    _MEMORY_PLANS.pop(patient_id, None)
    _MEMORY_LOGS.pop(patient_id, None)
    plans, logs = _get_store(patient_id)
    timeline = agent.build_timeline(patient_id, plans, logs, days=7)
    return {"success": True, "timeline": timeline}
