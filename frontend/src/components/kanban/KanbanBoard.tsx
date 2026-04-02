// frontend/src/components/kanban/KanbanBoard.tsx
import { useState } from "react";
import { DndContext, closestCorners, MouseSensor, TouchSensor, useSensor, useSensors } from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import type { Application, ApplicationStatus } from "../../types";
import { APPLICATION_STATUSES } from "../../types";
import KanbanColumn from "./KanbanColumn";
import RejectionModal from "./RejectionModal";
import ApplicationForm from "../applications/ApplicationForm";
import { useApplicationStore } from "../../store/applicationStore";
import toast from "react-hot-toast";

interface Props {
  applications: Application[];
}

export default function KanbanBoard({ applications }: Props) {
  const { updateStatus, deleteApplication } = useApplicationStore();
  const [pendingRejection, setPendingRejection] = useState<Application | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const overIdStr = String(over.id);
    const targetStatus: ApplicationStatus | undefined =
      APPLICATION_STATUSES.includes(overIdStr as ApplicationStatus)
        ? (overIdStr as ApplicationStatus)
        : applications.find((a) => a.id === Number(over.id))?.status;

    if (!targetStatus) return;

    const app = applications.find((a) => a.id === Number(active.id));
    if (!app || app.status === targetStatus) return;

    if (targetStatus === "탈락") {
      setPendingRejection(app);
      return;
    }

    try {
      await updateStatus(app.id, { status: targetStatus });
      toast.success(`${app.company_name} → ${targetStatus}`);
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
            <KanbanColumn
              key={status}
              status={status}
              applications={byStatus[status]}
              onEdit={(id) => setEditingId(id)}
              onDelete={(id) => setDeletingId(id)}
            />
          ))}
        </div>
      </DndContext>

      <RejectionModal
        isOpen={!!pendingRejection}
        companyName={pendingRejection?.company_name ?? ""}
        onConfirm={handleRejectionConfirm}
        onCancel={() => setPendingRejection(null)}
      />

      {editingId !== null && (
        <ApplicationForm
          isOpen={true}
          onClose={() => setEditingId(null)}
          editTarget={applications.find((a) => a.id === editingId)}
        />
      )}

      {deletingId !== null && (
        <ConfirmDeleteDialog
          companyName={applications.find((a) => a.id === deletingId)?.company_name ?? ""}
          onConfirm={async () => {
            try {
              await deleteApplication(deletingId);
              setDeletingId(null);
            } catch {
              toast.error("삭제에 실패했습니다");
              setDeletingId(null);
            }
          }}
          onCancel={() => setDeletingId(null)}
        />
      )}
    </>
  );
}

// Local helper — no new file needed
function ConfirmDeleteDialog({
  companyName,
  onConfirm,
  onCancel,
}: {
  companyName: string;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}) {
  const [isDeleting, setIsDeleting] = useState(false);
  // Component is unmounted by onConfirm (sets deletingId=null on both success/error)
  // so setIsDeleting(false) is intentionally absent
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-[#16161f] border border-[#25253a] rounded-xl shadow-lg p-6 w-72">
        <p className="text-sm text-[#e2e2ef] mb-4">{companyName}을(를) 삭제하시겠습니까?</p>
        <div className="flex justify-end gap-2">
          <button
            onClick={onCancel}
            disabled={isDeleting}
            className="text-sm text-[#7070a0] hover:bg-[#1e1e2e] rounded-lg px-3 py-1.5 disabled:opacity-50"
          >
            취소
          </button>
          <button
            disabled={isDeleting}
            onClick={async () => { setIsDeleting(true); await onConfirm(); }}
            className="text-sm bg-red-500 text-white px-3 py-1.5 rounded-lg hover:bg-red-600 disabled:opacity-50"
          >
            {isDeleting ? "삭제 중..." : "삭제"}
          </button>
        </div>
      </div>
    </div>
  );
}
