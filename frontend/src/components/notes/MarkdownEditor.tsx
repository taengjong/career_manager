// frontend/src/components/notes/MarkdownEditor.tsx
import { useState, useEffect } from "react";
import MDEditor from "@uiw/react-md-editor";
import { api } from "../../api/applications";
import toast from "react-hot-toast";

interface Props {
  applicationId: number;
  initialValue: string | null;
}

export default function MarkdownEditor({ applicationId, initialValue }: Props) {
  const [value, setValue] = useState(initialValue ?? "");
  const [savedValue, setSavedValue] = useState(initialValue ?? "");
  const [isSaving, setIsSaving] = useState(false);

  const isDirty = value !== savedValue;

  useEffect(() => {
    if (!isDirty) {
      setValue(initialValue ?? "");
      setSavedValue(initialValue ?? "");
    }
  }, [initialValue]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await api.saveNotes(applicationId, value);
      setSavedValue(value);
      toast.success("저장되었습니다");
    } catch {
      toast.error("저장에 실패했습니다");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div data-color-mode="light">
        <MDEditor
          value={value}
          onChange={(v) => setValue(v ?? "")}
          height={400}
          preview="live"
        />
      </div>
      <div className="flex justify-end">
        <button
          onClick={handleSave}
          disabled={!isDirty || isSaving}
          className={`px-4 py-2 text-sm rounded-lg transition-colors ${
            isDirty
              ? "bg-indigo-600 text-white hover:bg-indigo-700"
              : "bg-gray-100 text-gray-400 cursor-not-allowed"
          } disabled:opacity-60`}
        >
          {isSaving ? "저장 중..." : isDirty ? "저장" : "저장됨"}
        </button>
      </div>
    </div>
  );
}
