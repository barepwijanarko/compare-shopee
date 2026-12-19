import { LogOut } from 'lucide-react';
import { ROLE_PERMISSIONS } from '../types/shopee';
import { useAuth } from './AuthContext';

export type ActiveTab = 'analyzer' | 'history' | 'users';

interface TopBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
}

export function TopBar({ activeTab, onTabChange }: TopBarProps) {
  const { profile, permissions, signOutUser } = useAuth();

  const displayLabel = profile?.username || profile?.displayName || 'Akun';
  const roleLabel = profile?.role ? ROLE_PERMISSIONS[profile.role].label : '';

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-zinc-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onTabChange('analyzer')}
          className="flex items-center gap-2.5 text-zinc-900 hover:text-shopee-orange transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="w-7 h-7 rounded-md bg-shopee-orange text-white font-extrabold text-sm flex items-center justify-center shrink-0">
            S
          </span>
          <span className="text-[15px] font-bold tracking-tight whitespace-nowrap shrink-0">
            Shopee Trend Analyzer
          </span>
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="flex items-center gap-6 text-sm font-medium">
          <button
            type="button"
            onClick={() => onTabChange('analyzer')}
            className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'analyzer'
                ? 'border-shopee-orange text-zinc-900 font-semibold'
                : 'border-transparent text-zinc-500 hover:text-zinc-900'
            }`}
          >
            Analisa
          </button>
          <button
            type="button"
            onClick={() => onTabChange('history')}
            className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'history'
                ? 'border-shopee-orange text-zinc-900 font-semibold'
                : 'border-transparent text-zinc-500 hover:text-zinc-900'
            }`}
          >
            Riwayat
          </button>
          {permissions.canManageUsers && (
            <button
              type="button"
              onClick={() => onTabChange('users')}
              className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'users'
                  ? 'border-shopee-orange text-zinc-900 font-semibold'
                  : 'border-transparent text-zinc-500 hover:text-zinc-900'
              }`}
            >
              User &amp; Role
            </button>
          )}
        </nav>

        {/* Zone 3: Account logout action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => void signOutUser()}
            title={`Keluar (${displayLabel}${roleLabel ? ` · ${roleLabel}` : ''})`}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-zinc-200 hover:border-zinc-300 bg-white text-zinc-700 hover:text-zinc-900 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="max-w-[140px] truncate">
              {displayLabel}
              {roleLabel ? ` · ${roleLabel}` : ''}
            </span>
            <LogOut className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          </button>
        </div>
      </div>
    </header>
  );
}
