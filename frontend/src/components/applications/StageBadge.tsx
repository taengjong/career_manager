// frontend/src/components/applications/StageBadge.tsx
import type { Stage } from "../../types";
import { STAGE_COLORS } from "../../types";

interface Props {
  stage: Stage;
  className?: string;
}

export default function StageBadge({ stage, className = "" }: Props) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${STAGE_COLORS[stage]} ${className}`}>
      {stage}
    </span>
  );
}
