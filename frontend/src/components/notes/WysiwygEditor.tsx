// frontend/src/components/notes/WysiwygEditor.tsx
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";

interface Props {
  value: string;
  onBlur: (html: string) => void;
  placeholder?: string;
}

export default function WysiwygEditor({ value, onBlur, placeholder }: Props) {
  const editor = useEditor({
    extensions: [StarterKit],
    content: value,
    onBlur: ({ editor }) => {
      onBlur(editor.getHTML());
    },
  });

  if (!editor) return null;

  return (
    <div className="border border-[rgba(255,255,255,0.08)] rounded-lg overflow-hidden">
      <div className="flex items-center gap-1 px-2 py-1.5 border-b border-[rgba(255,255,255,0.06)] bg-[rgba(255,255,255,0.02)] flex-wrap">
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBold().run()}
          active={editor.isActive("bold")}
          title="굵게"
        >
          B
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleItalic().run()}
          active={editor.isActive("italic")}
          title="기울임"
        >
          <em>I</em>
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          active={editor.isActive("heading", { level: 2 })}
          title="제목2"
        >
          H2
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          active={editor.isActive("heading", { level: 3 })}
          title="제목3"
        >
          H3
        </ToolbarButton>
        <div className="w-px h-4 bg-[rgba(255,255,255,0.08)] mx-1" />
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          active={editor.isActive("bulletList")}
          title="목록"
        >
          •—
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          active={editor.isActive("orderedList")}
          title="번호 목록"
        >
          1—
        </ToolbarButton>
      </div>
      <div className="relative">
        {editor.isEmpty && placeholder && (
          <p className="absolute top-3 left-3 text-sm text-[#3f3f46] pointer-events-none select-none">
            {placeholder}
          </p>
        )}
        <EditorContent
          editor={editor}
          className="prose prose-sm prose-invert max-w-none px-3 py-3 min-h-[120px] focus-within:outline-none text-sm text-[#f4f4f5] [&_.ProseMirror]:outline-none [&_.ProseMirror]:bg-[rgba(255,255,255,0.02)]"
        />
      </div>
    </div>
  );
}

interface ToolbarButtonProps {
  onClick: () => void;
  active: boolean;
  title: string;
  children: React.ReactNode;
}

function ToolbarButton({ onClick, active, title, children }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      onMouseDown={(e) => {
        e.preventDefault();
        onClick();
      }}
      title={title}
      className={`px-1.5 py-0.5 text-xs rounded transition-colors font-mono ${
        active
          ? "bg-[rgba(96,165,250,0.15)] text-[#60a5fa]"
          : "text-[#52525b] hover:bg-[rgba(255,255,255,0.04)] hover:text-[#a1a1aa]"
      }`}
    >
      {children}
    </button>
  );
}
