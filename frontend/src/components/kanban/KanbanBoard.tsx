// frontend/src/components/kanban/KanbanBoard.tsx
import { useState } from "react";
import { DndContext, closestCorners, MouseSensor, TouchSensor, useSensor, useSensors } from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import type { Application, ApplicationStatus } from "../../types";
import { APPLICATION_STATUSES } from "../../types";
import KanbanColumn from "./KanbanColumn";
import RejectionModal from "./RejectionModal";
import { useApplicationStore } from "../../store/applicationStore";
import toast from "react-hot-toast";

interface Props {
  applications: Application[];
}

export default function KanbanBoard({ applications }: Props) {
  const { updateStatus } = useApplicationStore();
  const [pendingRejection, setPendingRejection] = useState<Application | null>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const targetStatus = over.id as ApplicationStatus;
    if (!APPLICATION_STATUSES.includes(targetStatus)) return;

    const app = applications.find((a) => a.id === Number(active.id));
    if (!app || app.status === targetStatus) return;

    // Block reverse to 진행중
    if (targetStatus === "진행중") {
      toast.error("ApplicationForm에서 상태를 변경해주세요");
      return;
    }

    if (targetStatus === "탈락") {
      setPendingRejection(app);
      return;
    }

    // 합격
    try {
      await updateStatus(app.id, { status: "합격" });
      toast.success(`${app.company_name} → 합격`);
    } catch {
      toast.error("상태 변경에 실패했습니다");
    }
  };

  const handleRejectionConfirm = async (reason: string | null) => {
    if (!pendingRejection) return;
    const app = pendingRejection;
    setPendingRejection(null);
    try {
      await updateStatus(app.id, { status: "탈락", rejection_reason: reason });
      toast.success(`${app.company_name} → 탈락`);
    } catch {
      toast.error("상태 변경에 실패했습니다");
    }
  };

  const byStatus = APPLICATION_STATUSES.reduce<Record<ApplicationStatus, Application[]>>(
    (acc, status) => {
      acc[status] = applications.filter((a) => a.status === status);
      return acc;
    },
    {} as Record<ApplicationStatus, Application[]>
  );

  return (
    <>
      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
        <div className="flex gap-3 overflow-x-auto pb-4">
          {APPLICATION_STATUSES.map((status) => (
            <KanbanColumn key={status} status={status} applications={byStatus[status]} />
          ))}
        </div>
      </DndContext>
      <RejectionModal
        isOpen={!!pendingRejection}
        companyName={pendingRejection?.company_name ?? ""}
        onConfirm={handleRejectionConfirm}
        onCancel={() => setPendingRejection(null)}
      />
    </>
  );
}
