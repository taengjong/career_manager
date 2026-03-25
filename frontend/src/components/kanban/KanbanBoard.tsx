// frontend/src/components/kanban/KanbanBoard.tsx
import { DndContext, closestCorners } from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import type { Application, Stage } from "../../types";
import { STAGES } from "../../types";
import KanbanColumn from "./KanbanColumn";
import { useApplicationStore } from "../../store/applicationStore";
import toast from "react-hot-toast";

interface Props {
  applications: Application[];
}

export default function KanbanBoard({ applications }: Props) {
  const { transitionStage } = useApplicationStore();

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const appId = Number(active.id);
    const targetStage = over.id as Stage;
    const app = applications.find((a) => a.id === appId);

    if (!app || app.current_stage === targetStage) return;

    try {
      await transitionStage(appId, {
        stage: targetStage,
        entered_at: new Date().toISOString().split("T")[0],
      });
      toast.success(`${app.company_name} → ${targetStage}`);
    } catch {
      toast.error("단계 변경에 실패했습니다");
    }
  };

  const byStage = STAGES.reduce<Record<Stage, Application[]>>(
    (acc, stage) => {
      acc[stage] = applications.filter((a) => a.current_stage === stage);
      return acc;
    },
    {} as Record<Stage, Application[]>
  );

  return (
    <DndContext collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
      <div className="flex gap-3 overflow-x-auto pb-4">
        {STAGES.map((stage) => (
          <KanbanColumn key={stage} stage={stage} applications={byStage[stage]} />
        ))}
      </div>
    </DndContext>
  );
}
