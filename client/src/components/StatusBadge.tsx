import { statusLabel, statusTone } from "../format";

export function StatusBadge({ status }: { status: string }) {
  return <span className={`badge ${statusTone(status)}`}>{statusLabel(status as never)}</span>;
}
