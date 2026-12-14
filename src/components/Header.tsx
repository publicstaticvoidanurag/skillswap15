import { ChevronDown } from 'lucide-react';
import { Member } from '../types/skillswap';
import { SkillSwapLogo } from './SkillSwapLogo';

export type ActiveTab = 'home' | 'marketplace' | 'sessions' | 'wallet' | 'mentor';

interface HeaderProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  members: Member[];
  activeMemberId: string;
  wallets: Record<string, number>;
  onSwitchMember: (memberId: string) => void;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'marketplace', label: 'Marketplace' },
  { id: 'sessions', label: 'My Sessions' },
  { id: 'wallet', label: 'Credit Wallet' },
  { id: 'mentor', label: 'Mentor Desk' },
];

export function Header({
  activeTab,
  onSelectTab,
  members,
  activeMemberId,
  wallets,
  onSwitchMember,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between gap-8 px-4 sm:px-6">
        {/* Zone 1: Brand mark */}
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600"
        >
          <SkillSwapLogo size="sm" />
        </button>

        {/* Zone 2: 5 clean single-line navigation links */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-4 whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                  isActive
                    ? 'text-slate-950 font-semibold dark:text-white'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-slate-900 dark:bg-blue-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action — Member switcher dropdown */}
        <div className="relative shrink-0">
          <label htmlFor="member-switcher" className="sr-only">
            Switch demo member
          </label>
          <select
            id="member-switcher"
            value={activeMemberId}
            onChange={(e) => onSwitchMember(e.target.value)}
            className="h-10 appearance-none rounded-lg border border-slate-300 bg-slate-50 pl-3 pr-8 text-sm font-medium text-slate-900 tabular-nums transition-colors duration-150 hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-slate-600"
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({(wallets[m.id] ?? 0).toLocaleString()} credits)
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400"
          />
        </div>
      </div>

      {/* Mobile navigation strip */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center gap-1 overflow-x-auto border-t border-slate-200 px-3 py-1.5 dark:border-slate-800"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`px-3 py-2 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                isActive
                  ? 'bg-slate-900 text-white dark:bg-blue-600'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
