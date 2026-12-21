import React from 'react';
import { Compass, Users, Video, Calendar, Sparkles, LayoutDashboard } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface BottomNavProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  onOpenAuth?: () => void;
}

export const BottomNavigation: React.FC<BottomNavProps> = ({ currentTab, onSelectTab, onOpenAuth }) => {
  const { userProfile } = useAuth();

  const items = [
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'teams', label: 'Teams', icon: Users },
    { id: 'videos', label: 'Videos', icon: Video },
    { id: 'events', label: 'Events', icon: Calendar },
    { id: 'dashboard', label: userProfile ? 'My Hub' : 'Sign In', icon: LayoutDashboard },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-lg border-t border-stone-200/80 px-2 py-1.5 flex items-center justify-around shadow-lg">
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = currentTab === item.id;
        return (
          <button
            key={item.id}
            onClick={() => {
              if (item.id === 'dashboard' && !userProfile && onOpenAuth) {
                onOpenAuth();
              } else {
                onSelectTab(item.id);
              }
            }}
            className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition-all ${
              isActive ? 'text-amber-700 font-bold scale-105' : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : 'stroke-2'}`} />
            <span className="text-[10px] mt-0.5 tracking-tight">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
