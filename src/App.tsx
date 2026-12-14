import { useEffect, useState } from 'react';
import { Moon, RotateCcw, Sun } from 'lucide-react';
import { ActiveTab, Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { MarketplaceView } from './components/MarketplaceView';
import { MySessionsView } from './components/MySessionsView';
import { WalletView } from './components/WalletView';
import { MentorDeskView } from './components/MentorDeskView';
import { BookingModal } from './components/BookingModal';
import {
  addSlotToOffer,
  bookSession,
  cancelSession,
  completeSession,
  createOffer,
  getMemberBalance,
  loadState,
  rateSession,
  resetDemoState,
  switchActiveMember,
  updateMemberEnrollmentId,
} from './engine/skillSwapEngine';
import { CreateOfferInput, Offer, SkillSwapState } from './types/skillswap';

const THEME_STORAGE_KEY = 'skillswap_theme_v1';

export default function App() {
  const [state, setState] = useState<SkillSwapState>(() => loadState());
  // Always initialize to 'home' so refreshing always lands on the Home Page
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [marketplaceSearchSeed, setMarketplaceSearchSeed] = useState('');
  const [selectedOffer, setSelectedOffer] = useState<Offer | null>(null);
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
  });
  const [, setClockTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockTick((t) => t + 1);
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    } else {
      root.classList.remove('dark');
      window.localStorage.setItem(THEME_STORAGE_KEY, 'light');
    }
  }, [isDark]);

  const activeMember = state.members.find((m) => m.id === state.activeMemberId);
  const activeBalance = getMemberBalance(state, state.activeMemberId);

  const handleSwitchMember = (memberId: string) => {
    setState((prev) => switchActiveMember(prev, memberId));
    setResetNotice(null);
  };

  const handleResetDemo = () => {
    const fresh = resetDemoState();
    setState(fresh);
    setSelectedOffer(null);
    setResetNotice('Demo data restored to starting balances and offers.');
    setTimeout(() => setResetNotice(null), 4000);
  };

  const handleBookSlot = (slotId: string) => {
    const result = bookSession(state, state.activeMemberId, slotId);
    setState(result.state);
    return result;
  };

  const handleCancelBooking = (bookingId: string) => {
    const result = cancelSession(state, bookingId, state.activeMemberId);
    setState(result.state);
    return result;
  };

  const handleRateBooking = (bookingId: string, score: number) => {
    const result = rateSession(state, bookingId, state.activeMemberId, score);
    setState(result.state);
    return result;
  };

  const handleCreateOffer = (input: CreateOfferInput) => {
    const result = createOffer(state, state.activeMemberId, input);
    setState(result.state);
    return result;
  };

  const handleAddSlot = (offerId: string, startsAtIso: string) => {
    const result = addSlotToOffer(state, state.activeMemberId, offerId, startsAtIso);
    setState(result.state);
    return result;
  };

  const handleCompleteBooking = (bookingId: string) => {
    const result = completeSession(state, bookingId, state.activeMemberId);
    setState(result.state);
    return result;
  };

  const navigateToTab = (tab: ActiveTab) => {
    setMarketplaceSearchSeed('');
    setActiveTab(tab);
  };

  const handleQuickSearchToMarketplace = (query: string) => {
    setMarketplaceSearchSeed(query);
    setActiveTab('marketplace');
  };

  const handleUpdateEnrollmentId = (memberId: string, newEnrollmentId: string) => {
    const result = updateMemberEnrollmentId(state, memberId, newEnrollmentId);
    setState(result.state);
    return result;
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Header
        activeTab={activeTab}
        onSelectTab={navigateToTab}
        members={state.members}
        activeMemberId={state.activeMemberId}
        wallets={state.wallets}
        onSwitchMember={handleSwitchMember}
      />

      {/* Workspace Utility Strip below Header */}
      <div className="border-b border-slate-200 bg-white/80 dark:border-slate-800 dark:bg-slate-900/50">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-2 text-xs sm:px-6">
          <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-400">
            <span>
              Viewing as{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">
                {activeMember?.name}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono font-semibold text-blue-700 tabular-nums dark:text-blue-400">
              {activeBalance.toLocaleString()} credits
            </span>
            {resetNotice && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-emerald-700 dark:text-emerald-400">
                  {resetNotice}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {isDark ? (
                <>
                  <Sun className="h-3.5 w-3.5" />
                  Light Mode
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  Dark Mode
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {activeTab === 'home' && (
          <HomeView
            state={state}
            onNavigateTab={navigateToTab}
            onSelectOffer={(offer) => setSelectedOffer(offer)}
            onSwitchMember={handleSwitchMember}
            onUpdateEnrollmentId={handleUpdateEnrollmentId}
            onQuickSearchToMarketplace={handleQuickSearchToMarketplace}
          />
        )}

        {activeTab === 'marketplace' && (
          <MarketplaceView
            state={state}
            initialSearchQuery={marketplaceSearchSeed}
            onSelectOffer={(offer) => setSelectedOffer(offer)}
            onNavigateTab={(tab) => navigateToTab(tab)}
          />
        )}

        {activeTab === 'sessions' && (
          <MySessionsView
            state={state}
            onCancelBooking={handleCancelBooking}
            onRateBooking={handleRateBooking}
            onBrowseMarketplace={() => navigateToTab('marketplace')}
          />
        )}

        {activeTab === 'wallet' && (
          <WalletView
            state={state}
            onBrowseMarketplace={() => navigateToTab('marketplace')}
            onOpenSessions={() => navigateToTab('sessions')}
          />
        )}

        {activeTab === 'mentor' && (
          <MentorDeskView
            state={state}
            onCreateOffer={handleCreateOffer}
            onAddSlot={handleAddSlot}
            onCompleteBooking={handleCompleteBooking}
          />
        )}
      </main>

      {/* Clean Footer with Corner Enrollment Number */}
      <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-4 py-4 text-xs text-slate-500 sm:px-6 dark:text-slate-400">
          <p>
            SkillSwap · Teach one hour. Learn one hour. Keep every credit honest.
          </p>
          <p className="font-mono font-semibold text-slate-700 tabular-nums dark:text-slate-300">
            Enrollment No: {activeMember?.enrollmentId}
          </p>
        </div>
      </footer>

      <BookingModal
        offer={selectedOffer}
        state={state}
        onClose={() => setSelectedOffer(null)}
        onBookSlot={handleBookSlot}
        onGoToSessions={() => navigateToTab('sessions')}
      />
    </div>
  );
}
