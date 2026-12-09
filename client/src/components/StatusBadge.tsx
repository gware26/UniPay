import { Ban, CheckCircle2, Clock, XCircle } from "lucide-react";
import { statusLabel, statusTone } from "../format";

export function StatusBadge({ status }: { status: string }) {
  const tone = statusTone(status);
  const Icon =
    tone === "ok"
      ? CheckCircle2
      : tone === "bad"
        ? XCircle
        : tone === "warn"
          ? Clock
          : Ban;

  return (
    <span className={`badge ${tone}`}>
      <Icon size={13} aria-hidden="true" />
      <span>{statusLabel(status as never)}</span>
    </span>
  );
}
