// frontend/src/pages/ApplicationDetailPage.tsx
import { useCallback, useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import type { Application, ApplicationStage } from "../types";
import { api } from "../api/applications";
import StageTimeline from "../components/applications/StageTimeline";
import StageEditModal from "../components/applications/StageEditModal";
import StageNotesPanel from "../components/applications/StageNotesPanel";
import CommonNotesPanel from "../components/applications/CommonNotesPanel";
import StageBadge from "../components/applications/StageBadge";
import toast from "react-hot-toast";

export default function ApplicationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [application, setApplication] = useState<Application | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [stageEditOpen, setStageEditOpen] = useState(false);
  const [selectedStageId, setSelectedStageId] = useState<number | null>(null);

  const fetchApplication = useCallback(async () => {
    if (!id) return;
    try {
      const data = await api.get(Number(id));
      setApplication(data);
      setSelectedStageId((prev) => prev ?? data.current_stage_id ?? null);
    } catch {
      toast.error("지원 내역을 불러오지 못했습니다");
      navigate("/applications");
    } finally {
      setIsLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => { fetchApplication(); }, [fetchApplication]);

  if (isLoading) return <div className="p-6 text-center text-[#52525b]">불러오는 중...</div>;
  if (!application) return null;

  const stages = application.stages ?? [];
  const historyStageIds = new Set((application.stage_histories ?? []).map((h) => h.stage_id));
  const selectedStage = stages.find((s) => s.id === selectedStageId) ?? null;

  const handleStagesSaved = (newStages: ApplicationStage[]) => {
    setApplication((prev) => prev ? { ...prev, stages: newStages } : prev);
    fetchApplication();
  };

  const handleStageNoteSaved = (updatedStage: ApplicationStage) => {
    setApplication((prev) =>
      prev ? {
        ...prev,
        stages: prev.stages?.map((s) => s.id === updatedStage.id ? updatedStage : s),
      } : prev
    );
  };

  return (
    <div className="relative p-6 max-w-5xl mx-auto">
      {/* Ambient blob */}
      <div
        className="absolute top-0 right-16 w-40 h-40 rounded-full bg-[rgba(96,165,250,0.05)] pointer-events-none"
        style={{ filter: "blur(60px)", zIndex: 0 }}
      />

      <div className="relative" style={{ zIndex: 1 }}>
        <div className="flex items-start justify-between mb-8">
          <div>
            <button
              onClick={() => navigate(-1)}
              className="text-sm text-[#52525b] hover:text-[#a1a1aa] mb-2 flex items-center gap-1 transition-colors"
            >
              ← 목록으로
            </button>
            <h1 className="text-2xl font-bold text-[#f4f4f5]">{application.company_name}</h1>
            <p className="text-[#a1a1aa] mt-0.5">{application.position}</p>
          </div>
          <div className="flex items-center gap-3">
            <StageBadge
              label={application.current_stage_name ?? "—"}
              status={application.status}
              className="text-sm px-3 py-1"
            />
            <button
              onClick={() => setStageEditOpen(true)}
              className="text-sm text-[#52525b] hover:text-[#60a5fa] border border-[rgba(255,255,255,0.08)] hover:border-[rgba(96,165,250,0.30)] px-3 py-1 rounded-lg transition-colors"
            >
              단계 편집
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 flex flex-col gap-6">
            <StageTimeline
              application={application}
              onTransition={fetchApplication}
              selectedStageId={selectedStageId}
              onStageSelect={setSelectedStageId}
            />
            <CommonNotesPanel
              applicationId={application.id}
              initialValue={application.notes}
            />
          </div>
          <div className="lg:col-span-2">
            {selectedStage ? (
              <StageNotesPanel
                key={selectedStage.id}
                stage={selectedStage}
                applicationId={application.id}
                onSaved={handleStageNoteSaved}
              />
            ) : (
              <div className="bg-[rgba(255,255,255,0.02)] rounded-xl border border-[rgba(255,255,255,0.06)] p-8 text-center text-[#3f3f46] text-sm">
                단계를 선택하면 노트를 작성할 수 있어요
              </div>
            )}
          </div>
        </div>
      </div>

      <StageEditModal
        isOpen={stageEditOpen}
        onClose={() => setStageEditOpen(false)}
        applicationId={application.id}
        currentStageId={application.current_stage_id}
        initialStages={stages}
        historyStageIds={historyStageIds}
        onSaved={handleStagesSaved}
      />
    </div>
  );
}
