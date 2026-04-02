import { NavLink } from "react-router-dom";

const navItems = [
  { to: "/", label: "대시보드", icon: "📊" },
  { to: "/applications", label: "지원 현황", icon: "📋" },
];

export default function Sidebar() {
  return (
    <aside className="w-56 bg-[#0f0f17] text-white flex flex-col py-6 px-4 shrink-0">
      <div className="text-lg font-bold text-[#818cf8] pb-4 mb-4 px-2 border-b border-[#1e1e2e]">Career Manager</div>
      <nav aria-label="Main navigation" className="flex flex-col gap-1">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                isActive
                  ? "bg-[rgba(129,140,248,0.1)] text-[#e8e8f8] border-r-2 border-[#818cf8]"
                  : "text-[#888899] hover:bg-[#1a1a28] hover:text-[#f0f0fa]"
              }`
            }
          >
            <span aria-hidden="true">{item.icon}</span>
            {item.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
