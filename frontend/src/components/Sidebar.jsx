import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Package, Volume2, Briefcase, FileBarChart } from 'lucide-react';

const Sidebar = () => {
  const menuItems = [
    { name: 'Dashboard', path: '/admin', icon: <LayoutDashboard size={20} /> },
    { name: 'Finans Raporları', path: '/finance', icon: <FileBarChart size={20} /> },
    { name: 'Müşteri Sesli Asistan', path: '/voice', icon: <Volume2 size={20} /> },
    { name: 'Yönetici Asistanı', path: '/boss-voice', icon: <Briefcase size={20} /> },
  ];

  return (
    <div className="w-64 bg-white border-r border-slate-200 h-full flex flex-col">
      <div className="p-6">
        <h1 className="text-2xl font-bold text-orange-600 flex items-center gap-2">
          <Package size={28} />
          KOBAI
        </h1>
        <p className="text-xs text-slate-500 mt-1">Yapay Zeka Destekli Yönetim</p>
      </div>
      <nav className="flex-1 px-4 space-y-2 mt-4">
        {menuItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                isActive
                  ? 'bg-orange-50 text-orange-700 font-medium'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-orange-600'
              }`
            }
          >
            {item.icon}
            {item.name}
          </NavLink>
        ))}
      </nav>
      <div className="p-4 m-4 bg-orange-50 rounded-xl border border-orange-100">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-8 h-8 rounded-full bg-orange-600 text-white flex items-center justify-center font-bold text-sm">
            AI
          </div>
          <div>
            <p className="text-sm font-medium text-slate-800">Sistem Aktif</p>
            <p className="text-xs text-slate-500">Ajanlar devrede</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
