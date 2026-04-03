import WysiwygEditor from "../notes/WysiwygEditor";
import { api } from "../../api/applications";
import toast from "react-hot-toast";

interface Props {
  applicationId: number;
  initialValue: string | null;
}

export default function CommonNotesPanel({ applicationId, initialValue }: Props) {
  const handleBlur = async (html: string) => {
    try {
      await api.saveNotes(applicationId, html);
    } catch {
      toast.error("메모 저장에 실패했습니다");
    }
  };

  return (
    <div className="bg-[rgba(255,255,255,0.02)] rounded-xl border border-[rgba(255,255,255,0.06)] p-5">
      <div className="mb-4">
        <h3 className="font-semibold text-[#f4f4f5]">공통 메모</h3>
        <p className="text-xs text-[#52525b] mt-0.5">기업 문화, 근무 방식 등</p>
      </div>
      <WysiwygEditor
        value={initialValue ?? ""}
        onBlur={handleBlur}
        placeholder="기업 문화, 근무 방식, 복지 등을 메모해두세요..."
      />
    </div>
  );
}
