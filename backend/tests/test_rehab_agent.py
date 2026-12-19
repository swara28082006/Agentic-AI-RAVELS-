import os
import sys
import unittest
from datetime import date, datetime, timedelta, timezone
from unittest.mock import MagicMock

# Allow running without optional runtime packages installed globally
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
if "olostep" not in sys.modules:
    sys.modules["olostep"] = MagicMock()

from agents.rehab_recovery_agent import RehabRecoveryAgent


class TestRehabRecoveryAgent(unittest.TestCase):
    def setUp(self):
        self.agent = RehabRecoveryAgent()
        self.today = date.today()
        self.plans = [
            {
                "id": "plan-1",
                "exercise_key": "vrikshasana",
                "exercise_name": "Vrikshasana (Tree Pose)",
                "activity_type": "asana",
                "target_duration_sec": 25,
                "expected_equipment": "Yoga mat",
                "active": True,
            },
            {
                "id": "plan-2",
                "exercise_key": "tadasana",
                "exercise_name": "Tadasana (Mountain Pose)",
                "activity_type": "asana",
                "target_duration_sec": 30,
                "expected_equipment": "Yoga mat",
                "active": True,
            },
        ]

    def test_late_backfill_is_flagged_and_supersedes_old_log(self):
        three_days_ago = (self.today - timedelta(days=3)).isoformat()
        now = datetime.now(timezone.utc).isoformat()
        logs = [
            {
                "id": "old-log",
                "exercise_key": "tadasana",
                "scheduled_for": three_days_ago,
                "recorded_at": f"{three_days_ago}T10:00:00+00:00",
                "status": "skipped",
                "completion_pct": 0,
                "source": "manual",
            },
            {
                "id": "new-backfill",
                "exercise_key": "tadasana",
                "scheduled_for": three_days_ago,
                "recorded_at": now,
                "status": "completed",
                "completion_pct": 100,
                "equipment_modified": True,
                "source": "backfill",
                "supersedes_log_id": "old-log",
            },
        ]
        tl = self.agent.build_timeline("p1", self.plans, logs, days=7)
        self.assertEqual(tl["counts"]["completed"], 1)
        self.assertEqual(tl["counts"]["skipped"], 0)
        self.assertEqual(tl["counts"]["late_logs"], 1)
        self.assertEqual(tl["counts"]["modified_equipment"], 1)

    def test_discomfort_pauses_reminders_and_alerts_clinician(self):
        two_days_ago = (self.today - timedelta(days=2)).isoformat()
        logs = [
            {
                "id": "disc-1",
                "exercise_key": "vrikshasana",
                "scheduled_for": two_days_ago,
                "recorded_at": f"{two_days_ago}T12:00:00+00:00",
                "status": "stopped_discomfort",
                "completion_pct": 40,
                "discomfort_level": 6,
                "discomfort_location": "Right knee",
                "source": "cv_camera",
            }
        ]
        tl = self.agent.build_timeline("p1", self.plans, logs, days=7)
        self.assertEqual(len(tl["discomfort_alerts"]), 1)
        vrik_decision = next(
            d for d in tl["reminder_decisions"] if d["exercise_key"] == "vrikshasana"
        )
        self.assertEqual(vrik_decision["action"], "pause_and_notify_clinician")
        self.assertFalse(vrik_decision["send_reminder"])

    def test_unlogged_gaps_trigger_gentle_checkin_not_alarm(self):
        tl = self.agent.build_timeline("p1", self.plans, [], days=7)
        self.assertEqual(tl["counts"]["unlogged_gap"], 14)
        self.assertEqual(len(tl["discomfort_alerts"]), 0)
        for d in tl["reminder_decisions"]:
            self.assertEqual(d["action"], "gentle_gap_checkin")
            self.assertTrue(d["send_reminder"])

    def test_privacy_guard_rejects_personal_olostep_queries(self):
        with self.assertRaises(ValueError):
            self.agent.build_safe_guidance_query("my knee pain during Tree Pose", "form")
        with self.assertRaises(ValueError):
            self.agent.build_safe_guidance_query("I have asthma and do breathing", "discomfort_safety")

        safe_q = self.agent.build_safe_guidance_query(
            "Overhead arm raises", "equipment", "resistance band"
        )
        self.assertIn("resistance band", safe_q)

        # Reject expanded personal patterns
        with self.assertRaises(ValueError):
            self.agent.build_safe_guidance_query("patient name John yoga", "form")
        with self.assertRaises(ValueError):
            self.agent.build_safe_guidance_query("i feel dizzy during tree pose", "form")

    def test_corrupted_discomfort_and_self_supersede_do_not_crash(self):
        today_iso = self.today.isoformat()
        logs = [
            {
                "id": "self-ref",
                "exercise_key": "tadasana",
                "scheduled_for": today_iso,
                "recorded_at": f"{today_iso}T09:00:00+00:00",
                "status": "completed",
                "completion_pct": 180,  # out of range -> clamped to 100
                "discomfort_level": "not-a-number",  # invalid -> coerced to None
                "supersedes_log_id": "self-ref",  # self-reference -> ignored
                "source": "cv_camera",
            }
        ]
        tl = self.agent.build_timeline("p1", self.plans, logs, days=7)
        self.assertEqual(tl["counts"]["completed"], 1)
        row = next(
            r for r in tl["rows"] if r["exercise_key"] == "tadasana" and r["date"] == today_iso
        )
        self.assertEqual(row["completion_pct"], 100)
        self.assertIsNone(row["discomfort_level"])


if __name__ == "__main__":
    unittest.main()
