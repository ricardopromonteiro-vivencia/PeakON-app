import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';

export default function BottomNav() {
  const { userProfile } = useAppStore();
  const role = userProfile?.role || 'client';

  return (
    <nav
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md flex items-stretch gap-1 px-2 min-[360px]:px-3 pt-2 bg-surface z-50 rounded-t-[1.5rem] min-[360px]:rounded-t-[2rem] border-t border-outline-variant/15 shadow-[0_-4px_24px_rgba(0,19,89,0.04)]"
      style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
    >
      {role === 'admin' && (
        <>
          <NavItem to="/admin" icon="admin_panel_settings" label="Global" />
          <NavItem to="/admin/exercises" icon="fitness_center" label="Exercícios" />
        </>
      )}
      {role === 'pt' && (
        <>
          <NavItem to="/" icon="dashboard" label="Dashboard" />
          <NavItem to="/agenda" icon="calendar_month" label="Agenda" />
          <NavItem to="/workouts" icon="fitness_center" label="Treinos" />
        </>
      )}
      {role === 'client' && (
        <>
          <NavItem to="/" icon="history" label="Timeline" />
          <NavItem to="/pack" icon="confirmation_number" label="Pack" />
          <NavItem to="/agenda" icon="calendar_month" label="Agenda" />
        </>
      )}
      <NavItem to="/profile" icon="person" label="Perfil" />
    </nav>
  );
}

function NavItem({ to, icon, label }) {
  return (
    <NavLink 
      to={to} 
      className={({ isActive }) => 
        `flex-1 min-w-0 flex flex-col items-center justify-center px-1 py-2 transition-transform duration-150 rounded-[1.2rem] active:scale-95 ${
          isActive 
            ? 'bg-secondary-container text-on-secondary-container' 
            : 'text-outline hover:text-primary hover:bg-surface-container-low'
        }`
      }
    >
      <span className="material-symbols-outlined text-[22px] min-[360px]:text-[24px]" style={{ fontVariationSettings: "'FILL' 1" }}>{icon}</span>
      <span className="max-w-full truncate font-medium text-[9px] min-[360px]:text-[10px] uppercase tracking-normal min-[360px]:tracking-wider mt-0.5 min-[360px]:mt-1">{label}</span>
    </NavLink>
  );
}
