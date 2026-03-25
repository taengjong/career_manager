// frontend/src/components/kanban/KanbanBoard.tsx
import { DndContext, closestCorners, MouseSensor, TouchSensor, useSensor, useSensors } from "@dnd-kit/core";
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

  // 클릭이 드래그로 오인되지 않도록 최소 이동 거리(8px) 설정
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const appId = Number(active.id);
    const targetStage = over.id as Stage;
    const app = applications.find((a) => a.id === appId);

    // over.id가 유효한 Stage 문자열인지 확인 (카드 ID 숫자가 들어오는 경우 무시)
    if (!STAGES.includes(targetStage)) return;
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
    <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
      <div className="flex gap-3 overflow-x-auto pb-4">
        {STAGES.map((stage) => (
          <KanbanColumn key={stage} stage={stage} applications={byStage[stage]} />
        ))}
      </div>
    </DndContext>
  );
}
