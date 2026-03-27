// frontend/src/pages/ApplicationDetailPage.tsx
import { useCallback, useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import type { Application, ApplicationStage } from "../types";
import { api } from "../api/applications";
import StageTimeline from "../components/applications/StageTimeline";
import StageEditModal from "../components/applications/StageEditModal";
import MarkdownEditor from "../components/notes/MarkdownEditor";
import StageBadge from "../components/applications/StageBadge";
import toast from "react-hot-toast";

export default function ApplicationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [application, setApplication] = useState<Application | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [stageEditOpen, setStageEditOpen] = useState(false);

  const fetchApplication = useCallback(async () => {
    if (!id) return;
    try {
      const data = await api.get(Number(id));
      setApplication(data);
    } catch {
      toast.error("지원 내역을 불러오지 못했습니다");
      navigate("/applications");
    } finally {
      setIsLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => { fetchApplication(); }, [fetchApplication]);

  if (isLoading) return <div className="p-6 text-center text-gray-400">불러오는 중...</div>;
  if (!application) return null;

  const stages = application.stages ?? [];
  const historyStageIds = new Set((application.stage_histories ?? []).map((h) => h.stage_id));

  const handleStagesSaved = (newStages: ApplicationStage[]) => {
    setApplication((prev) => prev ? { ...prev, stages: newStages } : prev);
    fetchApplication(); // Re-fetch to sync all derived fields
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* 헤더 */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <button
            onClick={() => navigate(-1)}
            className="text-sm text-gray-400 hover:text-gray-600 mb-2 flex items-center gap-1"
          >
            ← 목록으로
          </button>
          <h1 className="text-2xl font-bold text-gray-900">{application.company_name}</h1>
          <p className="text-gray-500 mt-0.5">{application.position}</p>
        </div>
        <div className="flex items-center gap-3">
          <StageBadge
            label={application.current_stage_name ?? "—"}
            status={application.status}
            className="text-sm px-3 py-1"
          />
          <button
            onClick={() => setStageEditOpen(true)}
            className="text-sm text-gray-400 hover:text-indigo-600 border border-gray-200 hover:border-indigo-300 px-3 py-1 rounded-lg transition-colors"
          >
            단계 편집
          </button>
        </div>
      </div>

      {/* 본문 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <StageTimeline application={application} onTransition={fetchApplication} />
        </div>
        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="font-semibold text-gray-900 mb-4">면접 준비 노트</h3>
            <MarkdownEditor
              applicationId={application.id}
              initialValue={application.notes_markdown}
            />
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
