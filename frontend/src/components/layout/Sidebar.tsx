import { NavLink } from "react-router-dom";

const navItems = [
  { to: "/", label: "Dashboard" },
  { to: "/applications", label: "Applications" },
];

export default function Sidebar() {
  return (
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
                  : "text-[#3f3f46] hover:text-[#a1a1aa] hover:bg-[rgba(255,255,255,0.03)]"
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
