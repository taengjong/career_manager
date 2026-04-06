import { useState } from "react";
import { NavLink } from "react-router-dom";
import client from "../../api/client";

const navItems = [
  { to: "/", label: "Dashboard" },
  { to: "/applications", label: "Applications" },
];

export default function Sidebar() {
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleReset() {
    setLoading(true);
    try {
      await client.delete("/admin/reset");
      setShowConfirm(false);
      setLoading(false);
      window.location.reload();
    } catch {
      alert("초기화에 실패했습니다.");
      setLoading(false);
    }
  }

  return (
    <>
      <aside className="w-[200px] bg-[rgba(255,255,255,0.02)] border-r border-[rgba(255,255,255,0.06)] flex flex-col py-6 px-4 shrink-0">
        <div className="text-xs font-black text-[#f4f4f5] leading-tight pb-4 mb-4 px-2 border-b border-[rgba(255,255,255,0.06)]">
          Career<br />Manager
        </div>
        <nav aria-label="Main navigation" className="flex flex-col gap-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `px-3 py-2 rounded-lg text-sm transition-colors ${
                  isActive
                    ? "bg-[rgba(96,165,250,0.10)] text-[#60a5fa] border-l-2 border-[#3b82f6]"
                    : "text-[#71717a] hover:text-[#a1a1aa] hover:bg-[rgba(255,255,255,0.03)]"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto pt-4 border-t border-[rgba(255,255,255,0.06)]">
          <button
            onClick={() => setShowConfirm(true)}
            className="w-full px-3 py-2 rounded-lg text-xs text-[#f87171] border border-[rgba(248,113,113,0.3)] hover:bg-[rgba(248,113,113,0.06)] transition-colors"
          >
            데이터 초기화
          </button>
        </div>
      </aside>

      {showConfirm && (
        <div
          className="fixed inset-0 bg-black/60 flex items-center justify-center z-50"
          onClick={() => setShowConfirm(false)}
          onKeyDown={(e) => e.key === "Escape" && setShowConfirm(false)}
          tabIndex={-1}
        >
          <div
            className="bg-[#0c0e14] border border-[rgba(255,255,255,0.08)] rounded-xl p-6 w-80"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-sm font-semibold text-[#f4f4f5] mb-2">데이터 초기화</h2>
            <p className="text-xs text-[#71717a] mb-6">
              모든 지원 데이터가 삭제됩니다. 되돌릴 수 없습니다.
            </p>
            <div className="flex gap-2 justify-end">
              <button
                autoFocus
                onClick={() => setShowConfirm(false)}
                className="px-4 py-2 text-xs text-[#71717a] hover:text-[#a1a1aa] transition-colors"
              >
                취소
              </button>
              <button
                onClick={handleReset}
                disabled={loading}
                className="px-4 py-2 text-xs bg-[rgba(248,113,113,0.12)] text-[#f87171] border border-[rgba(248,113,113,0.3)] rounded-lg hover:bg-[rgba(248,113,113,0.2)] disabled:opacity-50 transition-colors"
              >
                {loading ? "삭제 중..." : "삭제"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
