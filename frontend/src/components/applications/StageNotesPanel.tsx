import WysiwygEditor from "../notes/WysiwygEditor";
import { api } from "../../api/applications";
import type { ApplicationStage } from "../../types";
import toast from "react-hot-toast";

interface Props {
  stage: ApplicationStage;
  applicationId: number;
  onSaved: (updatedStage: ApplicationStage) => void;
}

export default function StageNotesPanel({ stage, applicationId, onSaved }: Props) {
  const handleBlur = async (html: string) => {
    try {
      const updated = await api.saveStageNotes(applicationId, stage.id, html);
      onSaved(updated);
    } catch {
      toast.error("노트 저장에 실패했습니다");
    }
  };

  return (
    <div className="bg-[rgba(255,255,255,0.02)] rounded-xl border border-[rgba(255,255,255,0.06)] p-5">
      <h3 className="font-semibold text-[#f4f4f5] mb-4">{stage.name} 노트</h3>
      <WysiwygEditor
        value={stage.notes ?? ""}
        onBlur={handleBlur}
        placeholder={`${stage.name} 단계 준비 내용을 작성하세요...`}
      />
    </div>
  );
}
