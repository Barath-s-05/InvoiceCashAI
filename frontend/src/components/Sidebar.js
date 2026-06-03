import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, Upload, FileText, Users, ShieldAlert,
  PhoneCall, BarChart3, Bell, LogOut, ChevronLeft, ChevronRight,
  Receipt
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const links = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/upload', icon: Upload, label: 'Upload Invoice' },
  { to: '/invoices', icon: FileText, label: 'Invoices' },
  { to: '/clients', icon: Users, label: 'Risk Scoring' },
  { to: '/fraud', icon: ShieldAlert, label: 'Fraud Detection' },
  { to: '/collections', icon: PhoneCall, label: 'Collections' },
  { to: '/analytics', icon: BarChart3, label: 'Analytics' },
];

const Sidebar = ({ collapsed, setCollapsed }) => {
  const { logout } = useAuth();

  return (
    <aside className={`fixed left-0 top-0 h-screen bg-[#1A1D27] border-r border-[#2A2D3A] z-40 transition-all duration-300 ${collapsed ? 'w-16' : 'w-60'}`}>
      <div className="flex items-center gap-3 px-4 h-16 border-b border-[#2A2D3A]">
        <Receipt className="text-accent flex-shrink-0" size={24} />
        {!collapsed && <span className="font-bold text-lg tracking-tight">Invoice<span className="text-accent">Cash</span></span>}
      </div>

      <nav className="p-3 space-y-1">
        {links.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 ${
                isActive
                  ? 'bg-accent/10 text-accent border border-accent/20'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`
            }
          >
            <Icon size={20} className="flex-shrink-0" />
            {!collapsed && <span className="text-sm font-medium">{label}</span>}
          </NavLink>
        ))}
      </nav>

      <div className="absolute bottom-4 left-0 right-0 px-3 space-y-1">
        <NavLink
          to="/notifications"
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 ${
              isActive
                ? 'bg-accent/10 text-accent border border-accent/20'
                : 'text-gray-400 hover:text-white hover:bg-white/5'
            }`
          }
        >
          <Bell size={20} className="flex-shrink-0" />
          {!collapsed && <span className="text-sm font-medium">Notifications</span>}
        </NavLink>

        <button onClick={logout} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/5 w-full transition-all duration-200">
          <LogOut size={20} className="flex-shrink-0" />
          {!collapsed && <span className="text-sm font-medium">Logout</span>}
        </button>

        <button
          onClick={() => setCollapsed(!collapsed)}
          className="flex items-center justify-center px-3 py-2 rounded-lg text-gray-500 hover:text-white hover:bg-white/5 w-full transition-all duration-200"
        >
          {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
