// frontend/src/components/applications/StageBadge.tsx
import type { ApplicationStatus } from "../../types";
import { STATUS_COLORS } from "../../types";

interface Props {
  label: string;
  status?: ApplicationStatus;
  className?: string;
}

export default function StageBadge({ label, status, className = "" }: Props) {
  const colorClass = status ? STATUS_COLORS[status] : "bg-[rgba(136,136,170,0.2)] text-[#8888aa]";
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${colorClass} ${className}`}>
      {label}
    </span>
  );
}
