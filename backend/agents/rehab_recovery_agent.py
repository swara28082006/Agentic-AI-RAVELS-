"""
rehab_recovery_agent.py — Dedicated Specialist Agent for Home Recovery,
Yoga/Asana/Meditation CV Confirmation, Gap Reconciliation, and Smart Reminders.

Core responsibilities:
1. Separate scheduled date, performed_at, and recorded_at so late/backfilled logs
   update the shared patient–clinician picture accurately.
2. Distinguish gap meanings instead of treating every gap as a skip:
   - unlogged_gap: no log yet (gentle check-in)
   - skipped: intentional skip (no clinical alarm)
   - partial / modified equipment: credit progress + surface adaptations
   - stopped_discomfort: pause reminders + alert clinician immediately
3. Provide general, non-personal form, equipment-substitution, and safety guidance
   using the existing Olostep service.
"""
import re
from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from agents.base_agent import AgentResult, BaseAgent
from olostep_service import answer_health_question

VALID_STATUSES = {
    "completed",
    "partial",
    "skipped",
    "stopped_discomfort",
    "unlogged_gap",
}

PERSONAL_PATTERN = re.compile(
    r"\b(my|mine|i have|i am|i'm|i take|i use|i feel|patient record|patient id|patient name|uhid|phone|email|address)\b",
    re.IGNORECASE,
)


def _parse_iso_dt(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    try:
        cleaned = value.replace("Z", "+00:00")
        dt = datetime.fromisoformat(cleaned)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except Exception:
        return None


def _parse_iso_date(value: Optional[str]) -> Optional[date]:
    if not value:
        return None
    try:
        return date.fromisoformat(str(value)[:10])
    except Exception:
        return None


class RehabRecoveryAgent(BaseAgent):
    name = "rehab_recovery_agent"
    description = (
        "Reconciles between-visit yoga, meditation, and exercise sessions from browser CV "
        "and manual/backfilled logs, classifies gaps accurately, and governs reminders."
    )

    async def run(self, task: str, context: Dict[str, Any]) -> AgentResult:
        action = context.get("action", "timeline")
        patient_id = str(context.get("patient_id") or "")

        if action == "guidance":
            try:
                guidance = await self.fetch_safe_guidance(
                    activity=str(context.get("activity") or task),
                    query_type=str(context.get("query_type") or "form"),
                    equipment=context.get("equipment"),
                )
                return AgentResult(
                    success=True,
                    data=guidance,
                    message=guidance["answer"],
                    agent_name=self.name,
                )
            except Exception as exc:
                return AgentResult(
                    success=False,
                    message=f"Could not fetch Olostep guidance: {exc}",
                    agent_name=self.name,
                    errors=[str(exc)],
                )

        plans = context.get("plans") or []
        logs = context.get("logs") or []
        days = max(1, min(30, int(context.get("days") or 7)))
        timeline = self.build_timeline(patient_id=patient_id, plans=plans, logs=logs, days=days)

        if action == "reminders":
            decisions = self.decide_reminders(timeline)
            return AgentResult(
                success=True,
                data={"patient_id": patient_id, "decisions": decisions},
                message=f"Generated {len(decisions)} gap-aware reminder decisions.",
                agent_name=self.name,
            )

        return AgentResult(
            success=True,
            data=timeline,
            message="Built reconciled home recovery timeline.",
            agent_name=self.name,
        )

    def annotate_log(self, log: Dict[str, Any]) -> Dict[str, Any]:
        """Compute late-log delay and reconciliation metadata for a session log."""
        item = dict(log)
        scheduled_dt = _parse_iso_date(item.get("scheduled_for"))
        recorded_dt = _parse_iso_dt(item.get("recorded_at")) or datetime.now(timezone.utc)
        performed_dt = _parse_iso_dt(item.get("performed_at"))

        logged_delay_days = 0
        if scheduled_dt:
            logged_delay_days = max(0, (recorded_dt.date() - scheduled_dt).days)
        elif performed_dt:
            logged_delay_days = max(0, (recorded_dt.date() - performed_dt.date()).days)

        is_late_log = logged_delay_days >= 1 or item.get("source") == "backfill"
        item["logged_delay_days"] = logged_delay_days
        item["is_late_log"] = is_late_log
        raw_discomfort = item.get("discomfort_level")
        discomfort_num: Optional[int] = None
        if raw_discomfort is not None:
            try:
                discomfort_num = max(0, min(10, int(raw_discomfort)))
            except (TypeError, ValueError):
                discomfort_num = None
        item["discomfort_level"] = discomfort_num
        item["needs_clinician_review"] = item.get("status") == "stopped_discomfort" or (
            discomfort_num is not None and discomfort_num >= 5
        )
        return item

    def build_timeline(
        self,
        patient_id: str,
        plans: List[Dict[str, Any]],
        logs: List[Dict[str, Any]],
        days: int = 7,
    ) -> Dict[str, Any]:
        """Merge prescribed weekly plan with latest effective logs per (exercise, day)."""
        days = max(1, min(30, int(days)))
        today = date.today()
        date_window = [(today - timedelta(days=offset)).isoformat() for offset in range(days - 1, -1, -1)]

        # Ignore self-referencing supersedes_log_id so a corrupted row cannot hide itself
        superseded_ids = {
            str(entry["supersedes_log_id"])
            for entry in logs
            if entry.get("supersedes_log_id")
            and str(entry["supersedes_log_id"]) != str(entry.get("id"))
        }

        annotated_logs = [self.annotate_log(entry) for entry in logs]
        effective_logs: Dict[tuple, Dict[str, Any]] = {}
        for entry in sorted(
            annotated_logs,
            key=lambda x: str(x.get("recorded_at") or x.get("created_at") or ""),
        ):
            if str(entry.get("id")) in superseded_ids:
                continue
            key = (entry.get("exercise_key"), str(entry.get("scheduled_for"))[:10])
            effective_logs[key] = entry

        rows: List[Dict[str, Any]] = []
        counts = {
            "completed": 0,
            "partial": 0,
            "skipped": 0,
            "stopped_discomfort": 0,
            "unlogged_gap": 0,
            "late_logs": 0,
            "modified_equipment": 0,
            "cv_confirmed": 0,
        }

        discomfort_alerts: List[Dict[str, Any]] = []
        active_plans = [p for p in plans if p.get("active", True)]

        for day_iso in date_window:
            for plan in active_plans:
                key = (plan["exercise_key"], day_iso)
                log = effective_logs.get(key)
                if log:
                    status = log.get("status", "unlogged_gap")
                    if status not in VALID_STATUSES:
                        status = "unlogged_gap"
                    try:
                        pct = max(0, min(100, int(log.get("completion_pct") or 0)))
                    except (TypeError, ValueError):
                        pct = 0
                    counts[status] += 1
                    if log.get("is_late_log"):
                        counts["late_logs"] += 1
                    if log.get("equipment_modified"):
                        counts["modified_equipment"] += 1
                    if log.get("source") == "cv_camera" and status in {"completed", "partial"}:
                        counts["cv_confirmed"] += 1
                    if status == "stopped_discomfort":
                        discomfort_alerts.append(
                            {
                                "log_id": log.get("id"),
                                "exercise_key": plan["exercise_key"],
                                "exercise_name": plan["exercise_name"],
                                "scheduled_for": day_iso,
                                "discomfort_level": log.get("discomfort_level"),
                                "discomfort_location": log.get("discomfort_location"),
                                "discomfort_note": log.get("discomfort_note"),
                            }
                        )
                    rows.append(
                        {
                            "date": day_iso,
                            "plan_id": plan.get("id"),
                            "exercise_key": plan["exercise_key"],
                            "exercise_name": plan["exercise_name"],
                            "activity_type": plan.get("activity_type", "asana"),
                            "target_duration_sec": plan.get("target_duration_sec", 30),
                            "target_reps": plan.get("target_reps"),
                            "expected_equipment": plan.get("expected_equipment", "Yoga mat"),
                            "status": status,
                            "completion_pct": pct,
                            "actual_duration_sec": log.get("actual_duration_sec"),
                            "actual_reps": log.get("actual_reps"),
                            "form_score": log.get("form_score"),
                            "camera_confidence": log.get("camera_confidence"),
                            "equipment_used": log.get("equipment_used"),
                            "equipment_modified": bool(log.get("equipment_modified")),
                            "modification_note": log.get("modification_note"),
                            "skip_reason": log.get("skip_reason"),
                            "discomfort_level": log.get("discomfort_level"),
                            "discomfort_location": log.get("discomfort_location"),
                            "discomfort_note": log.get("discomfort_note"),
                            "source": log.get("source", "manual"),
                            "performed_at": log.get("performed_at"),
                            "recorded_at": log.get("recorded_at"),
                            "is_late_log": bool(log.get("is_late_log")),
                            "logged_delay_days": int(log.get("logged_delay_days", 0)),
                            "log_id": log.get("id"),
                        }
                    )
                else:
                    counts["unlogged_gap"] += 1
                    rows.append(
                        {
                            "date": day_iso,
                            "plan_id": plan.get("id"),
                            "exercise_key": plan["exercise_key"],
                            "exercise_name": plan["exercise_name"],
                            "activity_type": plan.get("activity_type", "asana"),
                            "target_duration_sec": plan.get("target_duration_sec", 30),
                            "target_reps": plan.get("target_reps"),
                            "expected_equipment": plan.get("expected_equipment", "Yoga mat"),
                            "status": "unlogged_gap",
                            "completion_pct": 0,
                            "source": None,
                            "is_late_log": False,
                            "logged_delay_days": 0,
                            "equipment_modified": False,
                        }
                    )

        total_scheduled = max(1, len(rows))
        engaged_sessions = counts["completed"] + counts["partial"]
        weighted_score = sum(
            100 if r["status"] == "completed" else int(r.get("completion_pct") or 0)
            for r in rows
            if r["status"] in {"completed", "partial"}
        )
        completion_rate = round(weighted_score / total_scheduled)

        timeline = {
            "patient_id": patient_id,
            "window_days": days,
            "date_from": date_window[0],
            "date_to": date_window[-1],
            "plans": active_plans,
            "counts": counts,
            "total_scheduled": len(rows),
            "engaged_sessions": engaged_sessions,
            "completion_rate_pct": completion_rate,
            "discomfort_alerts": discomfort_alerts,
            "rows": rows,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
        timeline["reminder_decisions"] = self.decide_reminders(timeline)
        return timeline

    def decide_reminders(self, timeline: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Decide reminder behavior per exercise based on gap meaning."""
        decisions: List[Dict[str, Any]] = []
        rows_by_exercise: Dict[str, List[Dict[str, Any]]] = {}
        for row in timeline.get("rows", []):
            rows_by_exercise.setdefault(row["exercise_key"], []).append(row)

        for plan in timeline.get("plans", []):
            key = plan["exercise_key"]
            name = plan["exercise_name"]
            ex_rows = rows_by_exercise.get(key, [])
            has_discomfort = any(r["status"] == "stopped_discomfort" for r in ex_rows)
            unlogged_count = sum(1 for r in ex_rows if r["status"] == "unlogged_gap")
            skipped_count = sum(1 for r in ex_rows if r["status"] == "skipped")
            recent_late = any(r.get("is_late_log") for r in ex_rows[-2:])

            if has_discomfort:
                decisions.append(
                    {
                        "exercise_key": key,
                        "exercise_name": name,
                        "action": "pause_and_notify_clinician",
                        "send_reminder": False,
                        "reason": (
                            "Patient stopped this movement due to discomfort. "
                            "Reminders are paused and the clinician is flagged for review."
                        ),
                    }
                )
            elif recent_late:
                decisions.append(
                    {
                        "exercise_key": key,
                        "exercise_name": name,
                        "action": "cancel_reminder_backfilled",
                        "send_reminder": False,
                        "reason": (
                            "Patient recorded an earlier session late; pending reminders "
                            "were cleared and the shared timeline was reconciled."
                        ),
                    }
                )
            elif unlogged_count >= 2:
                decisions.append(
                    {
                        "exercise_key": key,
                        "exercise_name": name,
                        "action": "gentle_gap_checkin",
                        "send_reminder": True,
                        "reason": (
                            f"{unlogged_count} unlogged gaps detected — send a non-judgmental check-in "
                            "asking whether the session was done off-camera, skipped, or stopped for discomfort."
                        ),
                    }
                )
            elif skipped_count >= 2:
                decisions.append(
                    {
                        "exercise_key": key,
                        "exercise_name": name,
                        "action": "light_nudge_no_alarm",
                        "send_reminder": True,
                        "reason": (
                            f"Patient intentionally skipped {skipped_count} sessions (no discomfort). "
                            "Offer a shorter/modified option without escalating clinically."
                        ),
                    }
                )
            else:
                decisions.append(
                    {
                        "exercise_key": key,
                        "exercise_name": name,
                        "action": "keep_normal_schedule",
                        "send_reminder": True,
                        "reason": "On track — keep the standard gentle schedule.",
                    }
                )
        return decisions

    def build_safe_guidance_query(
        self,
        activity: str,
        query_type: str,
        equipment: Optional[str] = None,
    ) -> str:
        clean_activity = (activity or "").strip()
        clean_equipment = (equipment or "").strip()
        if not clean_activity:
            raise ValueError("Specify an exercise, yoga asana, or meditation activity.")
        if PERSONAL_PATTERN.search(clean_activity) or (
            clean_equipment and PERSONAL_PATTERN.search(clean_equipment)
        ):
            raise ValueError(
                "For privacy, Olostep guidance only accepts general, non-personal movement questions."
            )

        if query_type == "equipment":
            eq_text = clean_equipment or "standard equipment"
            return (
                f"What are safe, beginner-friendly home substitutes or modifications for "
                f"{clean_activity} when someone does not have {eq_text}? "
                f"Include safety notes from recognized sources like NHS, NIH, or Mayo Clinic."
            )
        if query_type == "discomfort_safety":
            return (
                f"When should a person pause {clean_activity} due to discomfort or pain and consult "
                f"a clinician or physiotherapist? Provide general, non-diagnostic safety guidance "
                f"from recognized public health sources (NHS, NIH, WHO, Mayo Clinic)."
            )
        return (
            f"Provide concise, safe form cues and beginner modifications (such as chair or wall support) "
            f"for {clean_activity}. Include precautions from recognized public health or medical sources."
        )

    async def fetch_safe_guidance(
        self,
        activity: str,
        query_type: str = "form",
        equipment: Optional[str] = None,
    ) -> Dict[str, Any]:
        prompt = self.build_safe_guidance_query(activity, query_type, equipment)
        result = await answer_health_question(prompt)
        return {
            "activity": activity.strip(),
            "query_type": query_type,
            "query_sent": prompt,
            "answer": result.get("answer", "No answer returned."),
            "sources": result.get("sources", []),
            "disclaimer": (
                "General educational information only — not a personal diagnosis. "
                "No patient identity, medical record, or camera data was sent to Olostep."
            ),
        }
