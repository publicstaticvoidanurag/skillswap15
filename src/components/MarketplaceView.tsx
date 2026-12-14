import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  Briefcase,
  CalendarX2,
  CheckCircle2,
  Code2,
  Globe,
  Layers,
  Music,
  Palette,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import {
  Offer,
  SkillCategory,
  SkillLevel,
  SkillSwapState,
} from '../types/skillswap';
import {
  getMemberBalance,
  getMentorLeaderboard,
  getOfferAverageRating,
  getOpenSlotsForOffer,
  getRecommendedOffers,
  MAX_ACTIVE_BOOKINGS,
  SKILL_CATEGORIES,
  SKILL_LEVELS,
} from '../engine/skillSwapEngine';
import { formatRelativeFromNow } from '../utils/formatters';
import { SkillSwap3DViewport } from './three/SkillSwap3DViewport';

type SortOption = 'default' | 'cost_asc' | 'cost_desc' | 'rating_desc';

interface MarketplaceViewProps {
  state: SkillSwapState;
  initialSearchQuery?: string;
  onSelectOffer: (offer: Offer) => void;
  onNavigateTab: (tab: 'sessions' | 'wallet' | 'mentor') => void;
}

const CATEGORY_ICON_MAP: Record<SkillCategory, typeof Code2> = {
  Programming: Code2,
  Design: Palette,
  Languages: Globe,
  Music: Music,
  Academics: BookOpen,
  Creative: Sparkles,
  Business: Briefcase,
};

export function MarketplaceView({
  state,
  initialSearchQuery = '',
  onSelectOffer,
  onNavigateTab,
}: MarketplaceViewProps) {
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [categoryFilter, setCategoryFilter] = useState<'All' | SkillCategory>('All');
  const [levelFilter, setLevelFilter] = useState<'All' | SkillLevel>('All');
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [rightRailTab, setRightRailTab] = useState<'leaderboard' | 'rules'>(
    'leaderboard'
  );

  useEffect(() => {
    if (initialSearchQuery) {
      setSearchQuery(initialSearchQuery);
    }
  }, [initialSearchQuery]);

  const now = new Date();
  const activeMember = state.members.find((m) => m.id === state.activeMemberId);
  const currentBalance = getMemberBalance(state, state.activeMemberId);
  const activeBookingsCount = state.bookings.filter(
    (b) => b.learnerId === state.activeMemberId && b.status === 'Booked'
  ).length;

  const memberNameById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const m of state.members) {
      map[m.id] = m.name;
    }
    return map;
  }, [state.members]);

  const categoryStats = useMemo(() => {
    return SKILL_CATEGORIES.map((cat) => {
      const catOffers = state.offers.filter((o) => o.category === cat);
      const openSlots = catOffers.reduce(
        (sum, o) => sum + getOpenSlotsForOffer(state, o.id, now).length,
        0
      );
      return {
        category: cat,
        offerCount: catOffers.length,
        openSlots,
      };
    });
  }, [state.offers, state.slots, state.bookings]);

  const maxCategorySlots = Math.max(
    1,
    ...categoryStats.map((c) => c.openSlots)
  );

  const enrichedOffers = useMemo(() => {
    return state.offers.map((offer) => {
      const openSlots = getOpenSlotsForOffer(state, offer.id, now);
      const rating = getOfferAverageRating(state, offer.id);
      const mentorName = memberNameById[offer.mentorId] ?? offer.mentorId;
      return {
        offer,
        openSlots,
        rating,
        mentorName,
      };
    });
  }, [state.offers, state.slots, state.bookings, state.ratings, memberNameById]);

  const filteredOffers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = enrichedOffers.filter(({ offer, mentorName }) => {
      if (categoryFilter !== 'All' && offer.category !== categoryFilter) {
        return false;
      }
      if (levelFilter !== 'All' && offer.level !== levelFilter) {
        return false;
      }
      if (q) {
        const matchesTitle = offer.title.toLowerCase().includes(q);
        const matchesMentor = mentorName.toLowerCase().includes(q);
        const matchesCategory = offer.category.toLowerCase().includes(q);
        if (!matchesTitle && !matchesMentor && !matchesCategory) return false;
      }
      return true;
    });

    if (sortBy === 'cost_asc') {
      filtered.sort((a, b) => a.offer.cost - b.offer.cost);
    } else if (sortBy === 'cost_desc') {
      filtered.sort((a, b) => b.offer.cost - a.offer.cost);
    } else if (sortBy === 'rating_desc') {
      filtered.sort((a, b) => {
        const ra = a.rating.average ?? -1;
        const rb = b.rating.average ?? -1;
        return rb - ra || b.rating.count - a.rating.count;
      });
    }
    return filtered;
  }, [enrichedOffers, searchQuery, categoryFilter, levelFilter, sortBy]);

  const recommendations = useMemo(
    () => getRecommendedOffers(state, state.activeMemberId, now),
    [state]
  );

  const leaderboard = useMemo(() => getMentorLeaderboard(state), [state]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    categoryFilter !== 'All' ||
    levelFilter !== 'All' ||
    sortBy !== 'default';

  const totalOpenSlots = categoryStats.reduce((s, c) => s + c.openSlots, 0);

  return (
    /* Orbix Clinical Light Bento Architecture + Neon Lime 3D Crystal Showcase + Sky Blue Metric Card */
    <div className="rounded-3xl border border-slate-200/90 bg-[#F4F5F7] p-4 text-slate-900 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100">
      <div className="flex flex-col gap-5 lg:flex-row">
        {/* Left Slim Vertical Category Icon Rail (mirrors Orbix left icon strip) */}
        <aside className="flex flex-row items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200/80 bg-white p-2 lg:w-16 lg:flex-col lg:justify-between lg:py-3 shrink-0 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-row gap-1.5 lg:flex-col">
            <button
              type="button"
              onClick={() => setCategoryFilter('All')}
              title="All Categories"
              aria-label="Filter: All Categories"
              className={`flex h-10 w-10 items-center justify-center rounded-xl text-xs font-semibold transition-colors shrink-0 ${
                categoryFilter === 'All'
                  ? 'bg-slate-950 text-white dark:bg-[#D4FA52] dark:text-slate-950'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <Layers className="h-4 w-4" />
            </button>

            {SKILL_CATEGORIES.map((cat) => {
              const Icon = CATEGORY_ICON_MAP[cat];
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  title={cat}
                  aria-label={`Filter: ${cat}`}
                  className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors shrink-0 ${
                    active
                      ? 'bg-[#FA4E2A] text-white'
                      : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('mentor')}
            title="Publish a Skill Offer"
            aria-label="Open Mentor Desk"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 text-white transition-colors hover:bg-slate-800 shrink-0 dark:bg-blue-600"
          >
            <ArrowUpRight className="h-4 w-4" />
          </button>
        </aside>

        {/* Main Bento Canvas */}
        <div className="min-w-0 flex-1 space-y-5">
          {/* Top Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                SkillSwap Catalog · {activeMember?.name} (
                <span className="font-mono font-semibold">{activeMember?.enrollmentId}</span>)
              </p>
              <h1 className="mt-0.5 font-display text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                Skill Marketplace
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by skill level"
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value as 'All' | SkillLevel)}
                className="h-10 rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="All">All Levels</option>
                {SKILL_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>

              <select
                aria-label="Sort offers"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="h-10 rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="default">Sort: Featured</option>
                <option value="cost_asc">Credits: Low → High</option>
                <option value="cost_desc">Credits: High → Low</option>
                <option value="rating_desc">Rating: Highest</option>
              </select>

              <button
                type="button"
                onClick={() => onNavigateTab('mentor')}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-slate-950 px-4 text-xs font-semibold text-white transition-transform duration-150 hover:-translate-y-0.5 hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-white dark:text-slate-950"
              >
                <span>Offer a Skill</span>
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/15 dark:bg-slate-900/15">
                  <ArrowUpRight className="h-3 w-3" />
                </span>
              </button>
            </div>
          </div>

          {/* Bento Analytics + 3D Showcase Row (12 cols) */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            {/* Left Wide White Bento Card: Open Slots Visualizer + Category Selector */}
            <section className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 xl:col-span-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Live Slot Availability
                  </p>
                  <div className="mt-1 flex items-baseline gap-3">
                    <span className="font-mono text-3xl font-bold text-slate-950 tabular-nums dark:text-white">
                      {totalOpenSlots} slots
                    </span>
                    <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-[#D4FA52]">
                      · {state.offers.length} total offers
                    </span>
                  </div>
                </div>
                <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                  {filteredOffers.length} shown
                </span>
              </div>

              {/* Rounded Vertical Pill Columns (Orbix Health-style bars with coral highlight) */}
              <div className="mt-6 grid grid-cols-7 items-end gap-2.5 pt-2">
                {categoryStats.map((stat) => {
                  const pct = Math.max(
                    22,
                    Math.round((stat.openSlots / maxCategorySlots) * 100)
                  );
                  const isSelected = categoryFilter === stat.category;
                  return (
                    <button
                      key={stat.category}
                      type="button"
                      onClick={() =>
                        setCategoryFilter(
                          isSelected ? 'All' : stat.category
                        )
                      }
                      className="group flex flex-col items-center gap-2 focus:outline-none"
                    >
                      <span className="font-mono text-[11px] font-semibold text-slate-600 tabular-nums dark:text-slate-300">
                        {stat.openSlots}
                      </span>
                      <div className="flex h-28 w-full items-end justify-center">
                        <div
                          style={{ height: `${pct}%` }}
                          className={`relative w-full max-w-[30px] rounded-full transition-all duration-200 ${
                            isSelected
                              ? 'bg-[#FA4E2A] shadow-md'
                              : 'bg-slate-200 group-hover:bg-slate-300 dark:bg-slate-800 dark:group-hover:bg-slate-700'
                          }`}
                        >
                          <span
                            className={`absolute left-1/2 top-1.5 h-2.5 w-2.5 -translate-x-1/2 rounded-full ${
                              isSelected ? 'bg-white' : 'bg-white/80 dark:bg-slate-600'
                            }`}
                          />
                        </div>
                      </div>
                      <span className="w-full truncate text-center text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                        {stat.category.slice(0, 5)}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Bottom Category Pill Strip */}
              <div className="mt-5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-4 dark:border-slate-800">
                {(['All', ...SKILL_CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      categoryFilter === cat
                        ? 'bg-[#D4FA52] text-slate-950'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </section>

            {/* Middle Stack (4 cols): Interactive 3D Skill Crystal in Lime Card + Sky Blue Quota Card */}
            <div className="flex flex-col gap-4 xl:col-span-4">
              {/* Neon Lime 3D Artifact Bento Card */}
              <div className="flex flex-col justify-between rounded-3xl bg-[#D4FA52] p-4 text-slate-950 shadow-xs">
                <div className="flex items-center justify-between px-1">
                  <div>
                    <p className="text-[11px] font-bold text-slate-800">
                      Interactive 3D Skill Core
                    </p>
                    <p className="font-display text-lg font-bold tracking-tight">
                      {recommendations.offers[0]?.title ?? 'Peer Exchange Matrix'}
                    </p>
                  </div>
                  {recommendations.offers[0] && (
                    <button
                      type="button"
                      onClick={() => onSelectOffer(recommendations.offers[0])}
                      className="rounded-full bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white transition-transform hover:scale-105 whitespace-nowrap shrink-0"
                    >
                      Quick Book
                    </button>
                  )}
                </div>

                <SkillSwap3DViewport
                  variant="marketplace-prism"
                  accentValue={currentBalance}
                  interactiveHint="Drag 3D skill crystal"
                  className="mt-3 h-44 w-full rounded-2xl bg-[#111318]"
                />
              </div>

              {/* Sky-Blue Bento Wallet & Booking Quota Card */}
              <div className="grid grid-cols-2 gap-3 rounded-3xl bg-[#DCF2FF] p-5 text-slate-950 dark:bg-sky-950/60 dark:text-sky-50">
                <div>
                  <p className="text-xs font-medium text-slate-600 dark:text-sky-200/80">
                    Available Credits
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                    {currentBalance.toLocaleString()}
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('wallet')}
                    className="mt-1.5 text-xs font-semibold text-slate-900 underline underline-offset-2 dark:text-sky-300"
                  >
                    Open Wallet →
                  </button>
                </div>
                <div className="border-l border-sky-200/80 pl-4 dark:border-sky-800">
                  <p className="text-xs font-medium text-slate-600 dark:text-sky-200/80">
                    Active Quota
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                    {activeBookingsCount} / {MAX_ACTIVE_BOOKINGS}
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('sessions')}
                    className="mt-1.5 text-xs font-semibold text-slate-900 underline underline-offset-2 dark:text-sky-300"
                  >
                    My Sessions →
                  </button>
                </div>
              </div>
            </div>

            {/* Right Rail (3 cols): Top Mentors Leaderboard / Booking Rules */}
            <aside className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-5 xl:col-span-3 dark:border-slate-800 dark:bg-slate-900">
              <div>
                <div className="flex items-center justify-between gap-2 pb-3">
                  <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    {rightRailTab === 'leaderboard' ? 'Top Mentors' : 'Booking Rules'}
                  </span>
                  <div className="flex items-center gap-1 rounded-full bg-slate-100 p-0.5 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => setRightRailTab('leaderboard')}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        rightRailTab === 'leaderboard'
                          ? 'bg-slate-950 text-white dark:bg-[#D4FA52] dark:text-slate-950'
                          : 'text-slate-500 hover:text-slate-900 dark:text-slate-400'
                      }`}
                    >
                      Mentors
                    </button>
                    <button
                      type="button"
                      onClick={() => setRightRailTab('rules')}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        rightRailTab === 'rules'
                          ? 'bg-slate-950 text-white dark:bg-[#D4FA52] dark:text-slate-950'
                          : 'text-slate-500 hover:text-slate-900 dark:text-slate-400'
                      }`}
                    >
                      Rules
                    </button>
                  </div>
                </div>

                {rightRailTab === 'leaderboard' ? (
                  <div className="space-y-2">
                    {leaderboard.slice(0, 5).map((row, idx) => (
                      <button
                        key={row.member.id}
                        type="button"
                        onClick={() => setSearchQuery(row.member.name)}
                        className="flex w-full items-center justify-between gap-2.5 rounded-2xl border border-slate-100 bg-slate-50/80 px-3 py-2.5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-slate-300 hover:bg-white dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-slate-600"
                      >
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                            <Trophy className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                            <span className="truncate">
                              {idx + 1}. {row.member.name}
                            </span>
                          </p>
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {row.member.roleTitle}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono text-xs font-bold text-slate-900 tabular-nums dark:text-slate-100">
                            {row.completedCount} done
                          </p>
                          <p className="font-mono text-[10px] text-slate-500 tabular-nums dark:text-slate-400">
                            {row.avgRating !== null ? `${row.avgRating.toFixed(1)} ★` : 'Unrated'}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <ul className="space-y-2.5 pt-1 text-xs text-slate-600 dark:text-slate-300">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      Enough credits required upfront
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      No past or already-taken slots
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      Maximum 3 active bookings at once
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      No overlapping session times
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      Members cannot book their own offer
                    </li>
                  </ul>
                )}
              </div>

              <div className="mt-3 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span>Click any mentor to filter offers</span>
              </div>
            </aside>
          </div>

          {/* Search Bar & Catalog Grid */}
          <section className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
              <div className="relative flex-1">
                <label htmlFor="marketplace-search" className="sr-only">
                  Search by title or mentor
                </label>
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="marketplace-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search skill title, category, or mentor name..."
                  className="h-11 w-full rounded-full border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="flex items-center gap-2.5">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Showing{' '}
                  <strong className="font-mono text-slate-900 tabular-nums dark:text-white">
                    {filteredOffers.length}
                  </strong>{' '}
                  of {state.offers.length} offers
                </span>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setCategoryFilter('All');
                      setLevelFilter('All');
                      setSortBy('default');
                    }}
                    className="inline-flex h-10 items-center gap-1 rounded-full border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reset
                  </button>
                )}
              </div>
            </div>

            {filteredOffers.length === 0 ? (
              <div className="py-12 text-center">
                <p className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  No matching skill offers
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Clear your search or category/level filters to browse all {state.offers.length} offers.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCategoryFilter('All');
                    setLevelFilter('All');
                    setSortBy('default');
                  }}
                  className="mt-4 rounded-full bg-slate-950 px-4 py-2 text-xs font-semibold text-white dark:bg-white dark:text-slate-950"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="mt-5 grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                {filteredOffers.map(({ offer, openSlots, rating, mentorName }) => {
                  const isFullyBooked = openSlots.length === 0;
                  const isOwnOffer = offer.mentorId === state.activeMemberId;
                  const nextSlot = openSlots[0];

                  return (
                    <article
                      key={offer.id}
                      className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 transition-all duration-200 hover:-translate-y-1 hover:border-slate-300 hover:bg-white hover:shadow-lg dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-slate-600 dark:hover:bg-slate-900"
                    >
                      <div>
                        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {offer.category} · {offer.level} · {offer.duration} min
                        </p>

                        <h2 className="mt-1.5 font-display text-lg font-bold text-slate-950 dark:text-white">
                          {offer.title}
                        </h2>

                        <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                          {offer.description}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                          <span>
                            Mentor: <strong>{mentorName}</strong>
                            {isOwnOffer ? ' (You)' : ''}
                          </span>
                          <span aria-hidden="true">·</span>
                          {rating.average !== null ? (
                            <span className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums">
                              <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                              {rating.average.toFixed(1)} ({rating.count})
                            </span>
                          ) : (
                            <span className="text-slate-400">No ratings yet</span>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-200/80 pt-3.5 dark:border-slate-800">
                        <div>
                          <p className="font-mono text-sm font-bold text-slate-950 tabular-nums dark:text-white">
                            {offer.cost.toLocaleString()} credits
                          </p>
                          {isFullyBooked ? (
                            <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 dark:text-red-400">
                              <CalendarX2 className="h-3 w-3" />
                              Fully Booked
                            </p>
                          ) : (
                            <p className="font-mono text-[11px] font-medium text-emerald-700 tabular-nums dark:text-emerald-400">
                              {openSlots.length} open ·{' '}
                              {nextSlot ? formatRelativeFromNow(nextSlot.startsAt, now) : ''}
                            </p>
                          )}
                        </div>

                        {isFullyBooked ? (
                          <button
                            type="button"
                            disabled
                            className="rounded-full border border-slate-200 bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-500 cursor-not-allowed whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-400"
                          >
                            Fully Booked
                          </button>
                        ) : isOwnOffer ? (
                          <button
                            type="button"
                            onClick={() => onSelectOffer(offer)}
                            className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 whitespace-nowrap shrink-0 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                          >
                            <AlertCircle className="h-3.5 w-3.5" />
                            Your Offer
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onSelectOffer(offer)}
                            className="rounded-full bg-slate-950 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#FA4E2A] whitespace-nowrap shrink-0 dark:bg-[#D4FA52] dark:text-slate-950 dark:hover:bg-white"
                          >
                            Book Slot
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
