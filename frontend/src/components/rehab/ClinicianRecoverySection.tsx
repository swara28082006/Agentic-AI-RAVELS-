import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { RecoveryTimelineCard } from "@/components/rehab/RecoveryTimelineCard";
import { fetchRehabTimeline, type RehabTimeline } from "@/lib/rehabApi";

interface ClinicianRecoverySectionProps {
  patientId: string;
}

export function ClinicianRecoverySection({ patientId }: ClinicianRecoverySectionProps) {
  const [timeline, setTimeline] = useState<RehabTimeline | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchRehabTimeline(patientId || "demo-patient", 7)
      .then((data) => {
        if (active) setTimeline(data);
      })
      .catch((err) => {
        if (active) setError(err?.message || "Could not load home recovery summary.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [patientId]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground py-4">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading shared home recovery picture...
      </div>
    );
  }

  if (error || !timeline) {
    return (
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
        {error || "Home recovery summary is currently unavailable."}
      </div>
    );
  }

  return (
    <RecoveryTimelineCard
      timeline={timeline}
      viewerRole="clinician"
      onTimelineUpdated={setTimeline}
    />
  );
}
