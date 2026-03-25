import { NavLink } from "react-router-dom";

const navItems = [
  { to: "/", label: "대시보드", icon: "📊" },
  { to: "/applications", label: "지원 현황", icon: "📋" },
];

export default function Sidebar() {
  return (
    <aside className="w-56 bg-gray-900 text-white flex flex-col py-6 px-4 shrink-0">
      <div className="text-lg font-bold text-indigo-400 mb-8 px-2">Career Manager</div>
      <nav aria-label="Main navigation" className="flex flex-col gap-1">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                isActive
                  ? "bg-indigo-600 text-white"
                  : "text-gray-400 hover:bg-gray-800 hover:text-white"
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
