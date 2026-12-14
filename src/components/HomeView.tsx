import { useEffect, useMemo, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import {
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  Check,
  ChevronDown,
  Download,
  GraduationCap,
  Home as HomeIcon,
  Pencil,
  Search,
  Send,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { ActiveTab } from './Header';
import { SkillSwapLogo } from './SkillSwapLogo';
import { ActionResult, Member, Offer, SkillSwapState } from '../types/skillswap';
import {
  getMemberBalance,
  getOpenSlotsForOffer,
  getRecommendedOffers,
  MAX_ACTIVE_BOOKINGS,
} from '../engine/skillSwapEngine';
import { downloadCsv, formatRelativeFromNow } from '../utils/formatters';

interface HomeViewProps {
  state: SkillSwapState;
  onNavigateTab: (tab: ActiveTab) => void;
  onSelectOffer: (offer: Offer) => void;
  onSwitchMember: (memberId: string) => void;
  onUpdateEnrollmentId: (
    memberId: string,
    newEnrollmentId: string
  ) => ActionResult<Member>;
  onQuickSearchToMarketplace: (query: string) => void;
}

export function HomeView({
  state,
  onNavigateTab,
  onSelectOffer,
  onSwitchMember,
  onUpdateEnrollmentId,
  onQuickSearchToMarketplace,
}: HomeViewProps) {
  const [quickQuery, setQuickQuery] = useState('');
  const [metricView, setMetricView] = useState<'credits' | 'offers'>('credits');
  const [hoveredOfferId, setHoveredOfferId] = useState<string | null>(null);
  const [isEditingEnrollment, setIsEditingEnrollment] = useState(false);
  const [draftEnrollmentId, setDraftEnrollmentId] = useState('');
  const [enrollmentError, setEnrollmentError] = useState<string | null>(null);

  useEffect(() => {
    setIsEditingEnrollment(false);
    setEnrollmentError(null);
  }, [state.activeMemberId]);

  const now = new Date();
  const activeMember = state.members.find((m) => m.id === state.activeMemberId);
  const balance = getMemberBalance(state, state.activeMemberId);

  const activeBookings = useMemo(
    () =>
      state.bookings.filter(
        (b) => b.learnerId === state.activeMemberId && b.status === 'Booked'
      ),
    [state.bookings, state.activeMemberId]
  );

  const openOffers = useMemo(
    () =>
      state.offers.filter(
        (o) => getOpenSlotsForOffer(state, o.id, now).length > 0
      ),
    [state.offers, state.slots, state.bookings]
  );

  const totalOpenSlots = useMemo(
    () =>
      state.offers.reduce(
        (sum, o) => sum + getOpenSlotsForOffer(state, o.id, now).length,
        0
      ),
    [state.offers, state.slots, state.bookings]
  );

  const totalCompleted = state.bookings.filter(
    (b) => b.status === 'Completed'
  ).length;

  const recommendations = useMemo(
    () => getRecommendedOffers(state, state.activeMemberId, now),
    [state]
  );

  // Student range tracks for "Peer Credit & Activity Performance" card
  const memberTracks = useMemo(() => {
    const list = state.members.map((m) => {
      const mBal = getMemberBalance(state, m.id);
      const offerCount = state.offers.filter((o) => o.mentorId === m.id).length;
      const openSlots = state.offers
        .filter((o) => o.mentorId === m.id)
        .reduce((s, o) => s + getOpenSlotsForOffer(state, o.id, now).length, 0);
      const bookedCount = state.bookings.filter(
        (b) => b.learnerId === m.id && b.status === 'Booked'
      ).length;
      const completedCount = state.bookings.filter(
        (b) => b.mentorId === m.id && b.status === 'Completed'
      ).length;
      return {
        member: m,
        balance: mBal,
        offerCount,
        openSlots,
        bookedCount,
        completedCount,
      };
    });
    if (metricView === 'credits') {
      list.sort((a, b) => b.balance - a.balance);
    } else {
      list.sort((a, b) => b.openSlots - a.openSlots);
    }
    return list;
  }, [state.members, state.offers, state.slots, state.bookings, metricView]);

  const maxTrackVal =
    metricView === 'credits'
      ? Math.max(8000, ...memberTracks.map((t) => t.balance))
      : Math.max(15, ...memberTracks.map((t) => t.openSlots));

  // Scatter matrix data: map every offer into (x: openSlots / duration, y: cost)
  const scatterOffers = useMemo(() => {
    return state.offers.map((offer, idx) => {
      const openCount = getOpenSlotsForOffer(state, offer.id, now).length;
      // x in [12..92] based on open slots + slight deterministic offset for readability
      const xPct = Math.min(92, Math.max(12, 16 + openCount * 16 + (idx % 3) * 4));
      // y in [14..88] inverted (higher cost higher up)
      const yPct = Math.min(
        86,
        Math.max(14, 92 - Math.round((offer.cost / 1600) * 76))
      );
      let dotColor = '#10B981'; // emerald (250-500 credits)
      if (openCount === 0 || offer.cost >= 1500) {
        dotColor = '#F43F5E'; // rose (full or top tier)
      } else if (offer.cost >= 750) {
        dotColor = '#F59E0B'; // amber (mid-high tier)
      }
      const mentor = state.members.find((m) => m.id === offer.mentorId);
      return {
        offer,
        openCount,
        xPct,
        yPct,
        dotColor,
        mentorName: mentor?.name ?? offer.mentorId,
      };
    });
  }, [state.offers, state.slots, state.bookings, state.members]);

  const hoveredScatterItem =
    scatterOffers.find((s) => s.offer.id === hoveredOfferId) ??
    scatterOffers[0];

  const avgCost = Math.round(
    state.offers.reduce((sum, o) => sum + o.cost, 0) /
      Math.max(1, state.offers.length)
  );

  const handleExportHomeSummary = () => {
    const memberLedger = state.ledger.filter(
      (l) => l.memberId === state.activeMemberId
    );
    downloadCsv(`skillswap-${state.activeMemberId}-summary.csv`, [
      ['Date', 'Type', 'Booking ID', 'Description', 'Amount (Credits)'],
      ...memberLedger.map((e) => [
        e.createdAt,
        e.transactionType,
        e.bookingId ?? '',
        e.description,
        String(e.amount),
      ]),
    ]);
  };

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onQuickSearchToMarketplace(quickQuery);
  };

  return (
    /* Sailio-inspired Dark Dashboard Workspace */
    <MotionConfig reducedMotion="user">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
        className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#0B0B0E] text-zinc-100 shadow-2xl"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Navigation Sidebar Rail */}
          <aside className="flex flex-col justify-between border-b border-zinc-800/80 bg-[#0E0E12] p-4 lg:col-span-3 lg:border-b-0 lg:border-r xl:col-span-2">
            <div className="space-y-6">
              <div className="flex items-center justify-between px-1.5 pt-1">
                <SkillSwapLogo size="sm" invertedText animated loop />
              </div>

            <nav aria-label="Home workspace navigation" className="space-y-1">
              <button
                type="button"
                onClick={() => onNavigateTab('home')}
                className="flex w-full items-center gap-2.5 rounded-lg border border-zinc-800 bg-zinc-900/90 px-3 py-2 text-xs font-semibold text-white"
              >
                <HomeIcon className="h-4 w-4 text-rose-500 shrink-0" />
                <span>Home</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('marketplace')}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-zinc-100"
              >
                <BookOpen className="h-4 w-4 shrink-0" />
                <span>Marketplace</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('sessions')}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-zinc-100"
              >
                <CalendarClock className="h-4 w-4 shrink-0" />
                <span>My Sessions</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('wallet')}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-zinc-100"
              >
                <Wallet className="h-4 w-4 shrink-0" />
                <span>Credit Wallet</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('mentor')}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-zinc-100"
              >
                <GraduationCap className="h-4 w-4 shrink-0" />
                <span>Mentor Desk</span>
              </button>

              <button
                type="button"
                onClick={() => onQuickSearchToMarketplace('')}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-zinc-100"
              >
                <Users className="h-4 w-4 shrink-0" />
                <span>All Mentors</span>
              </button>
            </nav>
          </div>

          {/* Bottom Sidebar Profile Quick-Switch */}
          <div className="mt-6 border-t border-zinc-800/80 pt-3">
            <label
              htmlFor="sidebar-student-select"
              className="block px-1.5 pb-1 text-[10px] font-medium text-zinc-500"
            >
              Active Student
            </label>
            <div className="relative">
              <select
                id="sidebar-student-select"
                value={state.activeMemberId}
                onChange={(e) => onSwitchMember(e.target.value)}
                className="h-9 w-full appearance-none rounded-lg border border-zinc-800 bg-zinc-900 pl-2.5 pr-7 text-xs font-semibold text-zinc-100 focus:border-rose-500 focus:outline-none"
              >
                {state.members.map((m) => (
                  <option key={m.id} value={m.id} className="bg-zinc-900 text-zinc-100">
                    {m.name} · {m.enrollmentId}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            </div>
          </div>
        </aside>

        {/* Main Right Dashboard Stage */}
        <div className="p-5 sm:p-6 lg:col-span-9 xl:col-span-10">
          {/* Top Dashboard Header Bar with Animated Brand Mark + Corner Enrollment ID + Export + Rose CTA */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800/80 pb-5">
            <div className="flex items-center gap-3">
              <SkillSwapLogo size="md" showText={false} animated loop />
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-white">
                  SkillSwap Dashboard
                </h1>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Active student: <strong className="text-zinc-200">{activeMember?.name}</strong> ·{' '}
                  <span className="font-mono text-emerald-400 tabular-nums">
                    {balance.toLocaleString()} credits
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Editable Enrollment ID in top-right corner of main homepage */}
              <div className="rounded-lg border border-zinc-800 bg-[#141418] px-3 py-1.5 text-right">
                <div className="flex items-center justify-end gap-1.5">
                  <span className="text-[10px] font-medium text-zinc-400">
                    Enrollment ID
                  </span>
                  {!isEditingEnrollment && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftEnrollmentId(activeMember?.enrollmentId ?? '');
                        setEnrollmentError(null);
                        setIsEditingEnrollment(true);
                      }}
                      aria-label="Edit student enrollment ID"
                      className="text-zinc-500 transition-colors hover:text-white"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                  )}
                </div>

                {isEditingEnrollment ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const res = onUpdateEnrollmentId(
                        state.activeMemberId,
                        draftEnrollmentId
                      );
                      if (res.ok) {
                        setIsEditingEnrollment(false);
                        setEnrollmentError(null);
                      } else {
                        setEnrollmentError(res.message);
                      }
                    }}
                    className="mt-0.5 flex items-center gap-1"
                  >
                    <input
                      type="text"
                      value={draftEnrollmentId}
                      onChange={(e) => setDraftEnrollmentId(e.target.value)}
                      maxLength={24}
                      aria-label="Enrollment ID input"
                      className="h-6 w-28 rounded border border-zinc-700 bg-zinc-900 px-1.5 font-mono text-xs font-bold text-white focus:border-rose-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Save enrollment ID"
                      className="flex h-6 w-6 items-center justify-center rounded bg-emerald-600 text-white hover:bg-emerald-500"
                    >
                      <Check className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingEnrollment(false);
                        setEnrollmentError(null);
                      }}
                      aria-label="Cancel editing enrollment ID"
                      className="flex h-6 w-6 items-center justify-center rounded border border-zinc-700 text-zinc-300 hover:bg-zinc-800"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </form>
                ) : (
                  <span className="font-mono text-xs font-bold text-white tabular-nums">
                    {activeMember?.enrollmentId}
                  </span>
                )}
                {enrollmentError && (
                  <p className="mt-0.5 text-[10px] text-rose-400">
                    {enrollmentError}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleExportHomeSummary}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-[#141418] px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-800 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('marketplace')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-600 whitespace-nowrap shrink-0"
              >
                Explore Offers
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Interactive Search Bar */}
          <form
            onSubmit={handleQuickSearchSubmit}
            className="mt-4 flex items-center gap-2 rounded-xl border border-zinc-800 bg-[#121216] p-1.5"
          >
            <Search className="ml-2.5 h-4 w-4 text-zinc-500 shrink-0" />
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Search skills or mentors (e.g. Python, Figma, Arjun)..."
              aria-label="Search skills or mentors from home"
              className="min-w-0 flex-1 bg-transparent px-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none sm:text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-700 whitespace-nowrap shrink-0"
            >
              Search
              <Send className="h-3 w-3" />
            </button>
          </form>

          {/* Main 2-Column Analytics & Interactive Swap Grid */}
          <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Left Stage (7 cols): Peer Range Track Card + Exchange Funnel & Quick-Book */}
            <div className="space-y-5 xl:col-span-7">
              {/* Card 1: Peer Credit & Activity Tracks */}
              <motion.section
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
                className="rounded-xl border border-zinc-800 bg-[#121216] p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-semibold text-white">
                      Student Credit &amp; Mentoring Performance
                    </h2>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-zinc-400">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-amber-400" />
                        Starting Grant
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-emerald-400" />
                        Open Slots
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-sky-400" />
                        Bookings
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-indigo-400" />
                        Balance
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-[#0B0B0E] p-1">
                    <button
                      type="button"
                      onClick={() => setMetricView('credits')}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        metricView === 'credits'
                          ? 'bg-zinc-800 text-white'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Wallet Credits
                    </button>
                    <button
                      type="button"
                      onClick={() => setMetricView('offers')}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        metricView === 'offers'
                          ? 'bg-zinc-800 text-white'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Open Slots
                    </button>
                  </div>
                </div>

                {/* Horizontal Range Tracks per Student */}
                <div className="mt-4 space-y-2">
                  {memberTracks.map((track) => {
                    const isSelected = track.member.id === state.activeMemberId;
                    const primaryVal =
                      metricView === 'credits' ? track.balance : track.openSlots;
                    const trackEndPct = Math.min(
                      96,
                      Math.max(24, Math.round((primaryVal / maxTrackVal) * 94))
                    );
                    const dot1 = Math.max(10, Math.round(trackEndPct * 0.25));
                    const dot2 = Math.max(20, Math.round(trackEndPct * 0.55));
                    const dot3 = Math.max(30, Math.round(trackEndPct * 0.78));

                    return (
                      <button
                        key={track.member.id}
                        type="button"
                        onClick={() => onSwitchMember(track.member.id)}
                        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                          isSelected
                            ? 'bg-zinc-800/80 ring-1 ring-zinc-700'
                            : 'hover:bg-zinc-900/70'
                        }`}
                      >
                        <div className="w-32 shrink-0 sm:w-36">
                          <p className="truncate text-xs font-semibold text-zinc-100">
                            {track.member.name}
                          </p>
                          <p className="font-mono text-[11px] text-zinc-400 tabular-nums">
                            {track.balance.toLocaleString()} credits · {track.member.enrollmentId}
                          </p>
                        </div>

                        {/* Track Bar with 4 Colored Milestone Dots */}
                        <div className="relative h-5 flex-1">
                          <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-zinc-800" />
                          <div
                            style={{ width: `${trackEndPct}%` }}
                            className="absolute left-0 top-1/2 h-3.5 -translate-y-1/2 rounded-full bg-zinc-800/90"
                          />
                          <span
                            style={{ left: `${dot1}%` }}
                            className="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-400"
                          />
                          <span
                            style={{ left: `${dot2}%` }}
                            className="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-400"
                          />
                          <span
                            style={{ left: `${dot3}%` }}
                            className="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-400"
                          />
                          <span
                            style={{ left: `${trackEndPct}%` }}
                            className="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-400"
                          />
                        </div>
                      </button>
                    );
                  })}

                  <div className="flex justify-between pl-36 pr-2 pt-1 font-mono text-[10px] text-zinc-500 tabular-nums">
                    {metricView === 'credits' ? (
                      <>
                        <span>1,000</span>
                        <span>3,000</span>
                        <span>5,000</span>
                        <span>7,000+ credits</span>
                      </>
                    ) : (
                      <>
                        <span>0 slots</span>
                        <span>5 slots</span>
                        <span>10 slots</span>
                        <span>15+ slots</span>
                      </>
                    )}
                  </div>
                </div>
              </motion.section>

              {/* Card 2: Exchange Funnel + Quick-Book Recommended Offers */}
              <motion.section
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
                className="rounded-xl border border-zinc-800 bg-[#121216] p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-semibold text-white">
                    Exchange Funnel &amp; Quick-Book Picks
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('marketplace')}
                    className="rounded-md border border-zinc-800 bg-[#18181D] px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:bg-zinc-800"
                  >
                    Open Catalog
                  </button>
                </div>

                {/* Stepped Conversion Funnel */}
                <div className="grid grid-cols-4 gap-2 rounded-lg border border-zinc-800/80 bg-[#0E0E12] p-3">
                  <div>
                    <p className="text-[11px] text-zinc-400">Skill Offers</p>
                    <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
                      {state.offers.length}
                    </p>
                    <div className="mt-2 h-8 rounded bg-zinc-800/90" />
                  </div>
                  <div>
                    <p className="text-[11px] text-zinc-400">Open Slots</p>
                    <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
                      {totalOpenSlots}
                    </p>
                    <div className="mt-3 h-7 rounded bg-zinc-800/75" />
                  </div>
                  <div>
                    <p className="text-[11px] text-zinc-400">Active Booked</p>
                    <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
                      {state.bookings.filter((b) => b.status === 'Booked').length}
                    </p>
                    <div className="mt-4 h-6 rounded bg-zinc-800/60" />
                  </div>
                  <div>
                    <p className="text-[11px] text-zinc-400">Completed</p>
                    <p className="mt-1 font-mono text-xl font-bold text-emerald-400 tabular-nums">
                      {totalCompleted}
                    </p>
                    <div className="mt-5 h-5 rounded bg-emerald-500/25" />
                  </div>
                </div>

                {/* 3 Quick-Book Recommended Offers */}
                <div className="space-y-2">
                  <p className="text-[11px] font-medium text-zinc-400">
                    Recommended for {activeMember?.name} ({recommendations.reason})
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {recommendations.offers.map((offer) => {
                      const nextSlot = getOpenSlotsForOffer(
                        state,
                        offer.id,
                        now
                      )[0];
                      return (
                        <button
                          key={offer.id}
                          type="button"
                          onClick={() => onSelectOffer(offer)}
                          className="flex flex-col justify-between rounded-lg border border-zinc-800 bg-[#17171C] p-3 text-left transition-colors hover:border-rose-500/70"
                        >
                          <div>
                            <p className="text-[10px] text-zinc-400">
                              {offer.category} · {offer.duration}m
                            </p>
                            <p className="mt-0.5 truncate text-xs font-semibold text-white">
                              {offer.title}
                            </p>
                          </div>
                          <div className="mt-2 flex items-center justify-between text-[11px]">
                            <span className="text-zinc-400">
                              {nextSlot
                                ? formatRelativeFromNow(nextSlot.startsAt, now)
                                : 'Open'}
                            </span>
                            <span className="font-mono font-bold text-rose-400 tabular-nums">
                              {offer.cost.toLocaleString()} credits
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </motion.section>
            </div>

            {/* Right Stage (5 cols): Key Metrics (Scatter Matrix + 4 Sparkline Cards) */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-3.5 xl:col-span-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-white">
                  Key Metrics
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigateTab('wallet')}
                  className="text-xs font-medium text-zinc-400 hover:text-white"
                >
                  Open Wallet →
                </button>
              </div>

              {/* Scatter Plot: Skill Offer Cost vs Slot Availability Matrix */}
              <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-zinc-200">
                    Offer Cost vs. Open Slots Matrix
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      hoveredScatterItem &&
                      onSelectOffer(hoveredScatterItem.offer)
                    }
                    className="rounded border border-zinc-800 bg-[#18181D] px-2 py-1 text-[10px] font-medium text-zinc-300 hover:bg-zinc-800"
                  >
                    {hoveredScatterItem?.openCount === 0
                      ? 'View Status'
                      : 'Book Selected'}
                  </button>
                </div>

                {/* Interactive SVG-like Coordinate Grid */}
                <div className="relative mt-3 h-40 rounded-lg border border-zinc-800/80 bg-[#0D0D10]">
                  {/* Grid lines */}
                  <div className="absolute inset-x-0 top-1/4 border-t border-zinc-800/50" />
                  <div className="absolute inset-x-0 top-2/4 border-t border-zinc-800/50" />
                  <div className="absolute inset-x-0 top-3/4 border-t border-zinc-800/50" />
                  <div className="absolute inset-y-0 left-1/4 border-l border-zinc-800/50" />
                  <div className="absolute inset-y-0 left-2/4 border-l border-zinc-800/50" />
                  <div className="absolute inset-y-0 left-3/4 border-l border-zinc-800/50" />

                  {/* Y-axis cost labels */}
                  <span className="absolute left-2 top-2 font-mono text-[9px] text-zinc-500">
                    1,500
                  </span>
                  <span className="absolute left-2 top-1/2 -translate-y-1/2 font-mono text-[9px] text-zinc-500">
                    750
                  </span>
                  <span className="absolute bottom-2 left-2 font-mono text-[9px] text-zinc-500">
                    250 credits
                  </span>

                  {/* Interactive Offer Dots */}
                  {scatterOffers.map((item) => {
                    const isFocused =
                      hoveredScatterItem?.offer.id === item.offer.id;
                    return (
                      <button
                        key={item.offer.id}
                        type="button"
                        onMouseEnter={() => setHoveredOfferId(item.offer.id)}
                        onFocus={() => setHoveredOfferId(item.offer.id)}
                        onClick={() => onSelectOffer(item.offer)}
                        style={{
                          left: `${item.xPct}%`,
                          top: `${item.yPct}%`,
                          backgroundColor: item.dotColor,
                        }}
                        aria-label={`${item.offer.title} — ${item.offer.cost.toLocaleString()} credits`}
                        className={`absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-transform ${
                          isFocused
                            ? 'scale-150 ring-2 ring-white'
                            : 'hover:scale-125'
                        }`}
                      />
                    );
                  })}
                </div>

                {hoveredScatterItem && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                    <span className="truncate font-medium text-zinc-200">
                      {hoveredScatterItem.offer.title} ({hoveredScatterItem.mentorName})
                    </span>
                    <span className="font-mono text-zinc-300 tabular-nums shrink-0">
                      {hoveredScatterItem.offer.cost.toLocaleString()} credits ·{' '}
                      {hoveredScatterItem.openCount === 0
                        ? 'Fully Booked'
                        : `${hoveredScatterItem.openCount} open`}
                    </span>
                  </div>
                )}
              </div>

              {/* 4 Stacked Sparkline KPI Cards */}
              <button
                type="button"
                onClick={() => onNavigateTab('wallet')}
                className="flex w-full items-center justify-between rounded-xl border border-zinc-800 bg-[#121216] p-4 text-left transition-colors hover:border-zinc-700"
              >
                <div>
                  <p className="text-[11px] text-zinc-400">Wallet Balance</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                    {balance.toLocaleString()} credits
                  </p>
                </div>
                <div className="text-right">
                  <span className="inline-block rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-400">
                    Reconciled
                  </span>
                  <svg
                    viewBox="0 0 80 24"
                    className="mt-1.5 h-6 w-20 text-emerald-400"
                    fill="none"
                  >
                    <path
                      d="M2 18 L18 14 L32 16 L48 9 L64 11 L78 4"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('marketplace')}
                className="flex w-full items-center justify-between rounded-xl border border-zinc-800 bg-[#121216] p-4 text-left transition-colors hover:border-zinc-700"
              >
                <div>
                  <p className="text-[11px] text-zinc-400">Open Skill Offers</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                    {openOffers.length}{' '}
                    <span className="text-xs font-normal text-zinc-400">
                      ({totalOpenSlots} slots)
                    </span>
                  </p>
                </div>
                <div className="text-right">
                  <span className="inline-block rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-400">
                    {state.offers.length} total
                  </span>
                  <svg
                    viewBox="0 0 80 24"
                    className="mt-1.5 h-6 w-20 text-emerald-400"
                    fill="none"
                  >
                    <path
                      d="M2 16 L16 12 L34 15 L50 8 L66 10 L78 5"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('sessions')}
                className="flex w-full items-center justify-between rounded-xl border border-zinc-800 bg-[#121216] p-4 text-left transition-colors hover:border-zinc-700"
              >
                <div>
                  <p className="text-[11px] text-zinc-400">Active Bookings</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                    {activeBookings.length} / {MAX_ACTIVE_BOOKINGS}
                  </p>
                </div>
                <div className="text-right">
                  <span className="inline-block rounded bg-rose-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-400">
                    2h refund rule
                  </span>
                  <svg
                    viewBox="0 0 80 24"
                    className="mt-1.5 h-6 w-20 text-rose-400"
                    fill="none"
                  >
                    <path
                      d="M2 14 L18 18 L34 11 L52 16 L66 9 L78 13"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('mentor')}
                className="flex w-full items-center justify-between rounded-xl border border-zinc-800 bg-[#121216] p-4 text-left transition-colors hover:border-zinc-700"
              >
                <div>
                  <p className="text-[11px] text-zinc-400">Average Offer Cost</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                    {avgCost.toLocaleString()} credits
                  </p>
                </div>
                <div className="text-right">
                  <span className="inline-block rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-400">
                    250–1,500
                  </span>
                  <svg
                    viewBox="0 0 80 24"
                    className="mt-1.5 h-6 w-20 text-emerald-400"
                    fill="none"
                  >
                    <path
                      d="M2 20 L18 17 L34 12 L50 14 L66 7 L78 4"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </button>
            </motion.div>
          </div>
        </div>
      </div>
      </motion.div>
    </MotionConfig>
  );
}
