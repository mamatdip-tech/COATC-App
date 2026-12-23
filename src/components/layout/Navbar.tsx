import React from 'react';
import {
  Users,
  Compass,
  PlaySquare,
  Calendar,
  LayoutDashboard,
  ShieldCheck,
  Globe,
  User as UserIcon,
  LogOut,
  Sparkles,
  Music,
  Coins,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Language } from '../../utils/localization';
import BRAND_CONFIG from '../../config/brand';

interface NavbarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  lang: Language;
  onToggleLang: () => void;
  onOpenAuth: (mode?: 'signin' | 'signup') => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  lang,
  onToggleLang,
  onOpenAuth,
}) => {
  const { userProfile, isAdmin, isSuperAdmin, logout } = useAuth();

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200/80">
      {/* Top Banner Notice & Language Switcher */}
      <div className="bg-amber-800 text-amber-50 px-4 py-1.5 text-xs font-medium">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 truncate">
            <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="truncate">{BRAND_CONFIG.shortDescription}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0 text-xs">
            <span className="hidden sm:inline text-amber-200/90 text-[11px]">
              {BRAND_CONFIG.tagline}
            </span>
            {/* Language Toggle */}
            <button
              onClick={onToggleLang}
              className="flex items-center gap-1 font-semibold bg-amber-950/60 hover:bg-amber-900 px-2 py-0.5 rounded text-[11px] ml-1"
            >
              <Globe className="w-3 h-3 text-amber-300" />
              {lang === 'en' ? 'ଓଡ଼ିଆ' : 'English'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Brand Logo & Title */}
        <div
          onClick={() => onSelectTab('explore')}
          className="flex items-center gap-2.5 cursor-pointer group"
          id="brand-logo"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-600 via-orange-500 to-amber-700 flex items-center justify-center text-white shadow-sm shadow-amber-600/30 group-hover:scale-105 transition-transform shrink-0">
            <img src="/icon.svg" alt="COATC" className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-display font-extrabold text-xl tracking-tight text-stone-900">
                {BRAND_CONFIG.name}
              </span>
              <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-1.5 py-0.5 rounded">
                ODISHA
              </span>
            </div>
            <p className="text-[11px] text-stone-500 font-medium hidden sm:block truncate max-w-sm">
              {BRAND_CONFIG.fullName}
            </p>
          </div>
        </div>

        {/* Desktop Navigation Links */}
        <nav className="hidden lg:flex items-center gap-1 bg-stone-100/80 p-1 rounded-xl border border-stone-200/60">
          <button
            onClick={() => onSelectTab('explore')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              currentTab === 'explore'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Home
          </button>
          <button
            onClick={() => onSelectTab('teams')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              currentTab === 'teams'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Discover
          </button>
          <button
            onClick={() => onSelectTab('teams')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-stone-600 hover:text-stone-900 transition-colors"
          >
            Artists
          </button>
          <button
            onClick={() => onSelectTab('teams')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-stone-600 hover:text-stone-900 transition-colors"
          >
            Teams
          </button>
          <button
            onClick={() => onSelectTab('videos')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              currentTab === 'videos'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Videos
          </button>
          <button
            onClick={() => onSelectTab('creators')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              currentTab === 'creators'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Creators
          </button>
          <button
            onClick={() => onSelectTab('events')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              currentTab === 'events'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Events
          </button>
          <button
            onClick={() => onSelectTab('rewards')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1 ${
              currentTab === 'rewards'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Coins className="w-3.5 h-3.5 text-amber-600" />
            <span>Rewards Pool</span>
          </button>
        </nav>

        {/* User Account / Auth Actions */}
        <div className="flex items-center gap-2">
          {userProfile ? (
            <div className="flex items-center gap-2">
              <button
                onClick={() => onSelectTab('dashboard')}
                title="Open Dashboard & Edit Profile Settings"
                aria-label="Open Dashboard and Edit Profile Settings"
                className={`flex items-center gap-2 p-1.5 sm:px-3 sm:py-1.5 rounded-xl border transition-all text-xs ${
                  currentTab === 'dashboard'
                    ? 'border-amber-600 bg-amber-50 text-amber-900 font-bold'
                    : 'border-stone-200 hover:border-stone-300 text-stone-700'
                }`}
              >
                {userProfile.photoURL ? (
                  <img
                    src={userProfile.photoURL}
                    alt={userProfile.displayName}
                    className="w-6 h-6 rounded-lg object-cover shrink-0"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-lg bg-amber-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                    {userProfile.displayName?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                )}
                <div className="hidden sm:block text-left">
                  <div className="font-semibold text-stone-900 leading-none truncate max-w-[110px]">
                    {userProfile.displayName}
                  </div>
                  <div className="text-[10px] text-amber-700 capitalize font-medium">
                    {isSuperAdmin
                      ? 'Super Admin'
                      : isAdmin
                      ? 'Admin'
                      : userProfile.onboardingCompleted
                      ? userProfile.primaryRole?.replace('_', ' ') || 'Member'
                      : 'Setup pending'}
                  </div>
                </div>
              </button>

              {isAdmin && (
                <button
                  onClick={() => onSelectTab('admin')}
                  className={`p-2 rounded-xl border text-xs font-bold transition-all flex items-center gap-1 ${
                    currentTab === 'admin'
                      ? 'bg-stone-900 text-white border-stone-900'
                      : 'border-stone-300 text-stone-700 hover:bg-stone-100'
                  }`}
                  title="Admin Dashboard"
                >
                  <ShieldCheck className="w-4 h-4 text-amber-500" />
                  <span className="hidden sm:inline">{isSuperAdmin ? 'Super Admin' : 'Admin'}</span>
                </button>
              )}

              <button
                onClick={() => void logout()}
                className="p-2 text-stone-400 hover:text-stone-700 rounded-xl hover:bg-stone-100"
                title="Log Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => onOpenAuth('signin')}
                className="px-3 py-1.5 rounded-xl text-stone-700 hover:text-stone-900 hover:bg-stone-100 font-bold text-xs transition-colors"
              >
                Login
              </button>
              <button
                onClick={() => onOpenAuth('signup')}
                className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-sm transition-colors"
              >
                Join COATC
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
