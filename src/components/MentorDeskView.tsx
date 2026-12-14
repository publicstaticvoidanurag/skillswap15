import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  CalendarPlus,
  CheckCircle2,
  Clock,
  GraduationCap,
  Layers,
  Plus,
  Search,
  Smile,
  Timer,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import {
  ActionResult,
  CreateOfferInput,
  SessionDuration,
  SkillCategory,
  SkillLevel,
  SkillSwapState,
} from '../types/skillswap';
import {
  getOfferAverageRating,
  getOpenSlotsForOffer,
  SKILL_CATEGORIES,
  SKILL_LEVELS,
} from '../engine/skillSwapEngine';
import {
  formatDateTime,
  formatRelativeFromNow,
  formatTimeRange,
  toLocalDateTimeInputValue,
} from '../utils/formatters';

interface MentorDeskViewProps {
  state: SkillSwapState;
  onCreateOffer: (input: CreateOfferInput) => ActionResult<unknown>;
  onAddSlot: (offerId: string, startsAtIso: string) => ActionResult<unknown>;
  onCompleteBooking: (bookingId: string) => ActionResult<unknown>;
}

type GeneralStatsMode = 'Offers' | 'Slots' | 'Bookings';

export function MentorDeskView({
  state,
  onCreateOffer,
  onAddSlot,
  onCompleteBooking,
}: MentorDeskViewProps) {
  const activeMember = state.members.find((m) => m.id === state.activeMemberId);

  // Tubik UI Interactive Controls (pure state, zero rotation/3D/motion)
  const [statsMode, setStatsMode] = useState<GeneralStatsMode>('Slots');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | SkillCategory>('All');

  // Offer Creation Form State
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<SkillCategory>('Programming');
  const [level, setLevel] = useState<SkillLevel>('Beginner');
  const [duration, setDuration] = useState<SessionDuration>(60);
  const [cost, setCost] = useState<number>(500);
  const [description, setDescription] = useState('');
  const [slotInput, setSlotInput] = useState(() => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    tomorrow.setMinutes(0, 0, 0);
    return toLocalDateTimeInputValue(tomorrow);
  });
  const [draftSlots, setDraftSlots] = useState<string[]>([]);
  const [formFeedback, setFormFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [bookingFeedback, setBookingFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [extraSlotInputs, setExtraSlotInputs] = useState<Record<string, string>>(
    {}
  );

  useEffect(() => {
    setFormFeedback(null);
    setBookingFeedback(null);
  }, [state.activeMemberId]);

  const now = new Date();

  const mentorOffers = useMemo(() => {
    return state.offers.filter((o) => {
      if (o.mentorId !== state.activeMemberId) return false;
      if (categoryFilter !== 'All' && o.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        if (
          !o.title.toLowerCase().includes(q) &&
          !o.category.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [state.offers, state.activeMemberId, categoryFilter, searchQuery]);

  const allMentorOffers = useMemo(
    () => state.offers.filter((o) => o.mentorId === state.activeMemberId),
    [state.offers, state.activeMemberId]
  );

  const mentorBookings = useMemo(() => {
    return state.bookings
      .filter((b) => {
        if (b.mentorId !== state.activeMemberId) return false;
        if (!searchQuery.trim()) return true;
        const q = searchQuery.trim().toLowerCase();
        const offer = state.offers.find((o) => o.id === b.offerId);
        const learner = state.members.find((m) => m.id === b.learnerId);
        return (
          b.id.toLowerCase().includes(q) ||
          (offer?.title.toLowerCase().includes(q) ?? false) ||
          (learner?.name.toLowerCase().includes(q) ?? false)
        );
      })
      .sort(
        (a, b) =>
          new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()
      );
  }, [state.bookings, state.activeMemberId, state.offers, state.members, searchQuery]);

  const totalOpenSlots = useMemo(() => {
    return allMentorOffers.reduce(
      (sum, o) => sum + getOpenSlotsForOffer(state, o.id, now).length,
      0
    );
  }, [allMentorOffers, state.slots, state.bookings]);

  const completedMentorBookings = mentorBookings.filter(
    (b) => b.status === 'Completed'
  );
  const cancelledMentorBookings = mentorBookings.filter(
    (b) => b.status === 'Cancelled'
  );
  const pendingBooked = mentorBookings.filter((b) => b.status === 'Booked');
  const totalEarned = completedMentorBookings.reduce((s, b) => s + b.cost, 0);
  const readyToCompleteCount = pendingBooked.filter(
    (b) => now.getTime() >= new Date(b.startsAt).getTime()
  ).length;

  const mentorOfferIds = useMemo(
    () => new Set(allMentorOffers.map((o) => o.id)),
    [allMentorOffers]
  );
  const mentorRatings = useMemo(
    () => state.ratings.filter((r) => mentorOfferIds.has(r.offerId)),
    [state.ratings, mentorOfferIds]
  );
  const avgMentorRating =
    mentorRatings.length > 0
      ? (
          mentorRatings.reduce((s, r) => s + r.score, 0) / mentorRatings.length
        ).toFixed(1)
      : null;

  // Sentiments / Outcome Donut percentages
  const totalBookingsForDonut = Math.max(1, mentorBookings.length);
  const completedPct = Math.round(
    (completedMentorBookings.length / totalBookingsForDonut) * 100
  );
  const bookedPct = Math.round(
    (pendingBooked.length / totalBookingsForDonut) * 100
  );
  const cancelledPct = Math.max(0, 100 - completedPct - bookedPct);

  // Category Mix Donut (mirrors Tubik "Platforms" card)
  const categoryBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const o of allMentorOffers) {
      counts[o.category] = (counts[o.category] ?? 0) + 1;
    }
    const entries = Object.entries(counts);
    const total = Math.max(1, allMentorOffers.length);
    const palette = ['#818CF8', '#38BDF8', '#A78BFA', '#34D399', '#F472B6'];
    return entries.map(([cat, count], idx) => ({
      category: cat,
      count,
      pct: Math.round((count / total) * 100),
      color: palette[idx % palette.length],
    }));
  }, [allMentorOffers]);

  const categoryConicGradient = useMemo(() => {
    if (categoryBreakdown.length === 0) {
      return 'conic-gradient(rgba(255,255,255,0.12) 0% 100%)';
    }
    let acc = 0;
    const stops = categoryBreakdown.map((item, i) => {
      const start = acc;
      const end = i === categoryBreakdown.length - 1 ? 100 : acc + item.pct;
      acc = end;
      return `${item.color} ${start}% ${end}%`;
    });
    return `conic-gradient(${stops.join(', ')})`;
  }, [categoryBreakdown]);

  // Vertical Pill Bar Chart Data for Tubik "General stats"
  const barChartItems = useMemo(() => {
    const sourceOffers = allMentorOffers.length > 0 ? allMentorOffers : state.offers.slice(0, 6);
    const items = sourceOffers.slice(0, 8).map((offer) => {
      const openSlots = getOpenSlotsForOffer(state, offer.id, now).length;
      const bookingCount = state.bookings.filter(
        (b) => b.offerId === offer.id
      ).length;
      const val =
        statsMode === 'Slots'
          ? openSlots
          : statsMode === 'Bookings'
          ? bookingCount
          : Math.round(offer.cost / 250);
      return {
        id: offer.id,
        label: offer.title.split(' ').slice(0, 2).join(' '),
        value: val,
      };
    });
    const maxVal = Math.max(1, ...items.map((i) => i.value));
    const peakIndex = items.reduce(
      (bestIdx, curr, idx) => (curr.value > items[bestIdx].value ? idx : bestIdx),
      0
    );
    return { items, maxVal, peakIndex };
  }, [allMentorOffers, state.offers, state.slots, state.bookings, statsMode]);

  // Time Spent in Sessions (mirrors Tubik bottom-left card)
  const totalMinutesLogged = mentorBookings.reduce(
    (sum, b) => sum + b.duration,
    0
  );
  const avgSessionMins =
    mentorBookings.length > 0
      ? Math.round(totalMinutesLogged / mentorBookings.length)
      : 0;

  const learnerBreakdown = useMemo(() => {
    const byLearner: Record<string, { name: string; role: string; minutes: number }> = {};
    for (const b of mentorBookings) {
      const learner = state.members.find((m) => m.id === b.learnerId);
      if (!learner) continue;
      if (!byLearner[learner.id]) {
        byLearner[learner.id] = {
          name: learner.name,
          role: `ID ${learner.enrollmentId}`,
          minutes: 0,
        };
      }
      byLearner[learner.id].minutes += b.duration;
    }
    const list = Object.values(byLearner).sort((a, b) => b.minutes - a.minutes);
    const maxMins = Math.max(60, ...list.map((l) => l.minutes));
    return { list, maxMins };
  }, [mentorBookings, state.members]);

  // Teach vs Learn Ratio per Peer (mirrors Tubik bottom-right "Talk to listen ratio" card)
  const teachLearnPeers = useMemo(() => {
    return state.members
      .filter((m) => m.id !== state.activeMemberId)
      .slice(0, 3)
      .map((m) => {
        const taughtCount = state.bookings.filter(
          (b) => b.mentorId === m.id
        ).length;
        const learnedCount = state.bookings.filter(
          (b) => b.learnerId === m.id
        ).length;
        const total = Math.max(1, taughtCount + learnedCount);
        const teachPct = Math.round((taughtCount / total) * 100);
        const learnPct = 100 - teachPct;
        return {
          member: m,
          teachPct,
          learnPct,
        };
      });
  }, [state.members, state.bookings, state.activeMemberId]);

  const handleAddDraftSlot = (customIso?: string) => {
    const raw = customIso ?? slotInput;
    if (!raw) {
      setFormFeedback({
        type: 'error',
        message: 'Choose a date and time before adding a slot.',
      });
      return;
    }
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) {
      setFormFeedback({
        type: 'error',
        message: 'Invalid date/time format.',
      });
      return;
    }
    const iso = parsed.toISOString();
    if (draftSlots.includes(iso)) {
      setFormFeedback({
        type: 'error',
        message: 'That slot is already added to this offer.',
      });
      return;
    }
    setDraftSlots((prev) =>
      [...prev, iso].sort(
        (a, b) => new Date(a).getTime() - new Date(b).getTime()
      )
    );
    setFormFeedback(null);
  };

  const handleAddQuickSlot = (offsetHours: number) => {
    const d = new Date(Date.now() + offsetHours * 60 * 60 * 1000);
    handleAddDraftSlot(d.toISOString());
  };

  const handleSubmitOffer = (e: React.FormEvent) => {
    e.preventDefault();
    const result = onCreateOffer({
      title,
      category,
      level,
      duration,
      cost,
      description,
      slotStartsAtList: draftSlots,
    });
    if (result.ok) {
      setTitle('');
      setDescription('');
      setDraftSlots([]);
      setFormFeedback({ type: 'success', message: result.message });
    } else {
      setFormFeedback({ type: 'error', message: result.message });
    }
  };

  const handleComplete = (bookingId: string) => {
    const result = onCompleteBooking(bookingId);
    setBookingFeedback({
      type: result.ok ? 'success' : 'error',
      message: result.message,
    });
  };

  const handleAddExtraSlot = (offerId: string) => {
    const raw = extraSlotInputs[offerId];
    if (!raw) {
      setBookingFeedback({
        type: 'error',
        message: 'Choose a future date and time to add a slot.',
      });
      return;
    }
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) {
      setBookingFeedback({
        type: 'error',
        message: 'Enter a valid date and time.',
      });
      return;
    }
    const result = onAddSlot(offerId, parsed.toISOString());
    setBookingFeedback({
      type: result.ok ? 'success' : 'error',
      message: result.message,
    });
    if (result.ok) {
      setExtraSlotInputs((prev) => ({ ...prev, [offerId]: '' }));
    }
  };

  return (
    /* Tubik Studio-inspired Deep Plum Frosted Analytics UI (100% static, zero 3D/rotatable canvas) */
    <div className="overflow-hidden rounded-3xl border border-purple-900/40 bg-gradient-to-br from-[#2B1D43] via-[#1E1430] to-[#130C21] p-4 text-white shadow-2xl sm:p-6">
      <div className="flex flex-col gap-5 lg:flex-row">
        {/* Left Floating Glass Icon Dock (mirrors Tubik sidebar rail) */}
        <aside className="flex flex-row items-center gap-2 overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.06] p-2 lg:w-14 lg:flex-col lg:justify-start lg:py-4 shrink-0">
          <a
            href="#mentor-analytics"
            title="Analytics Overview"
            aria-label="Analytics Overview"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-500/35 text-white hover:bg-purple-500/55 shrink-0"
          >
            <Layers className="h-4 w-4" />
          </a>
          <a
            href="#create-offer-panel"
            title="Publish Offer"
            aria-label="Publish Offer"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-purple-200/75 hover:bg-white/10 hover:text-white shrink-0"
          >
            <Plus className="h-4 w-4" />
          </a>
          <a
            href="#mentor-bookings-panel"
            title="Bookings Register"
            aria-label="Bookings Register"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-purple-200/75 hover:bg-white/10 hover:text-white shrink-0"
          >
            <Clock className="h-4 w-4" />
          </a>
          <a
            href="#mentor-offers-panel"
            title="Your Offers"
            aria-label="Your Offers"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-purple-200/75 hover:bg-white/10 hover:text-white shrink-0"
          >
            <BookOpen className="h-4 w-4" />
          </a>
        </aside>

        {/* Main Tubik Analytics & Operations Stage */}
        <div id="mentor-analytics" className="min-w-0 flex-1 space-y-5">
          {/* Top Search & Filter Bar (mirrors Tubik top header) */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-white">
                  Mentor Desk Analytics
                </h1>
                <p className="text-xs text-purple-200/75">
                  {activeMember?.name} · Enrollment{' '}
                  <span className="font-mono text-white">
                    {activeMember?.enrollmentId}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-purple-200/60" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Find any offer or learner..."
                  aria-label="Filter mentor offers or bookings"
                  className="h-9 w-52 rounded-xl border border-white/15 bg-white/[0.06] pl-8 pr-3 text-xs text-white placeholder:text-purple-200/50 focus:border-purple-400 focus:outline-none"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(e.target.value as 'All' | SkillCategory)
                }
                aria-label="Filter offers by category"
                className="h-9 rounded-xl border border-white/15 bg-white/[0.06] px-3 text-xs font-medium text-white focus:border-purple-400 focus:outline-none"
              >
                <option value="All" className="bg-[#1B122C] text-white">
                  All Categories
                </option>
                {SKILL_CATEGORIES.map((c) => (
                  <option key={c} value={c} className="bg-[#1B122C] text-white">
                    {c}
                  </option>
                ))}
              </select>

              <a
                href="#create-offer-panel"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-purple-400/35 bg-purple-500/30 px-3.5 text-xs font-semibold text-white hover:bg-purple-500/45 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                New Skill Offer
              </a>
            </div>
          </div>

          {/* Row 1 (Tubik Core Bento): Left/Center "General stats" (8 cols) + Right Stacked Donut Cards (4 cols) */}
          <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            {/* General Stats Card (mirrors Tubik large chart card) */}
            <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.06] p-5 xl:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-purple-300" />
                  <h2 className="font-display text-base font-semibold text-white">
                    General stats
                  </h2>
                </div>

                {/* 3-Way Segmented Toggle (Offers / Slots / Bookings) */}
                <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#181028] p-1">
                  {(['Offers', 'Slots', 'Bookings'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setStatsMode(mode)}
                      className={`rounded-lg px-3 py-1 text-xs font-medium ${
                        statsMode === mode
                          ? 'bg-white/15 text-white'
                          : 'text-purple-200/70 hover:text-white'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-12">
                {/* Left Stacked Sub-Cards inside General stats */}
                <div className="grid grid-cols-2 gap-3 md:col-span-4 md:grid-cols-1">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-4">
                    <p className="text-xs text-purple-200/75">Total sessions</p>
                    <div className="mt-2 flex items-baseline gap-2.5">
                      <span className="font-mono text-3xl font-bold text-white tabular-nums">
                        {mentorBookings.length}
                      </span>
                      <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
                        {totalOpenSlots} open
                      </span>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-4">
                    <p className="text-xs text-purple-200/75">
                      Credits earned
                    </p>
                    <div className="mt-2 flex items-baseline gap-2.5">
                      <span className="font-mono text-3xl font-bold text-white tabular-nums">
                        {totalEarned.toLocaleString()}
                      </span>
                      <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-sky-300">
                        {avgMentorRating ? `${avgMentorRating}★` : 'New'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right Vertical Pill Bar Chart (mirrors Tubik bars with highlighted peak badge) */}
                <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#1A112A]/60 p-4 md:col-span-8">
                  <div className="flex items-center justify-between text-[11px] text-purple-200/70">
                    <span>
                      {statsMode === 'Slots'
                        ? 'Open Slots per Offer'
                        : statsMode === 'Bookings'
                        ? 'Bookings per Offer'
                        : 'Offer Tier (×250 credits)'}
                    </span>
                    <span className="font-mono">
                      {allMentorOffers.length} offers
                    </span>
                  </div>

                  <div className="mt-4 flex h-44 items-end gap-3 pt-6">
                    {barChartItems.items.map((item, idx) => {
                      const heightPct = Math.max(
                        16,
                        Math.round((item.value / barChartItems.maxVal) * 100)
                      );
                      const isPeak = idx === barChartItems.peakIndex;
                      return (
                        <div
                          key={item.id}
                          className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                        >
                          {isPeak && (
                            <span className="rounded-md border border-white/15 bg-[#2A1D42] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white tabular-nums">
                              {item.value}
                            </span>
                          )}
                          <div className="flex h-28 w-full items-end justify-center">
                            <div
                              style={{ height: `${heightPct}%` }}
                              className={`w-3 rounded-full ${
                                isPeak
                                  ? 'bg-gradient-to-t from-purple-600 via-violet-400 to-sky-300'
                                  : 'bg-white/80'
                              }`}
                            />
                          </div>
                          <span className="w-full truncate text-center text-[10px] text-purple-200/75">
                            {item.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Two Stacked Donut Cards (Platforms/Categories + Sentiments/Outcomes) */}
            <div className="flex flex-col gap-4 xl:col-span-4">
              {/* Top Donut Card: Offer Categories Mix */}
              <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-5">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-sky-300" />
                  <h2 className="font-display text-sm font-semibold text-white">
                    Categories
                  </h2>
                </div>

                <div className="mt-4 flex items-center justify-between gap-4">
                  <div className="flex-1 space-y-2 text-xs">
                    {categoryBreakdown.length === 0 ? (
                      <p className="text-purple-200/70">No offers yet</p>
                    ) : (
                      categoryBreakdown.map((item) => (
                        <div
                          key={item.category}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="inline-flex items-center gap-2 text-purple-100">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: item.color }}
                            />
                            {item.category}
                          </span>
                          <span className="font-mono font-semibold text-purple-200 tabular-nums">
                            {item.pct}%
                          </span>
                        </div>
                      ))
                    )}
                  </div>

                  <div
                    className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full"
                    style={{ background: categoryConicGradient }}
                  >
                    <div className="flex h-14 w-14 flex-col items-center justify-center rounded-full bg-[#211636]">
                      <span className="font-mono text-xs font-bold text-white tabular-nums">
                        {allMentorOffers.length}
                      </span>
                      <span className="text-[9px] text-purple-200/75">
                        offers
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Donut Card: Session Outcomes (mirrors Tubik Sentiments) */}
              <div className="flex-1 rounded-2xl border border-white/10 bg-white/[0.06] p-5">
                <div className="flex items-center gap-2">
                  <Smile className="h-4 w-4 text-emerald-300" />
                  <h2 className="font-display text-sm font-semibold text-white">
                    Session outcomes
                  </h2>
                </div>

                <div className="mt-4 flex items-center justify-between gap-4">
                  <div className="flex-1 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-purple-100">
                        <span className="h-2 w-2 rounded-full bg-emerald-400" />
                        Completed
                      </span>
                      <span className="font-mono font-semibold text-purple-200 tabular-nums">
                        {completedPct}%
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-purple-100">
                        <span className="h-2 w-2 rounded-full bg-sky-400" />
                        Booked
                      </span>
                      <span className="font-mono font-semibold text-purple-200 tabular-nums">
                        {bookedPct}%
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-purple-100">
                        <span className="h-2 w-2 rounded-full bg-rose-400" />
                        Cancelled
                      </span>
                      <span className="font-mono font-semibold text-purple-200 tabular-nums">
                        {cancelledPct}%
                      </span>
                    </div>
                  </div>

                  <div
                    className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full"
                    style={{
                      background: `conic-gradient(#34d399 0% ${completedPct}%, #38bdf8 ${completedPct}% ${
                        completedPct + bookedPct
                      }%, #fb7185 ${completedPct + bookedPct}% 100%)`,
                    }}
                  >
                    <div className="flex h-14 w-14 flex-col items-center justify-center rounded-full bg-[#211636]">
                      <span className="font-mono text-xs font-bold text-white tabular-nums">
                        {mentorBookings.length}
                      </span>
                      <span className="text-[9px] text-purple-200/75">
                        total
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Row 2 (Tubik Split Cards): "Time spent in sessions" + "Teach vs learn ratio" */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Left Card: Time Spent Mentoring */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <Timer className="h-4 w-4 text-purple-300" />
                  <h2 className="font-display text-sm font-semibold text-white">
                    Time spent in sessions
                  </h2>
                </div>
                <div className="flex items-center gap-4 text-[11px] text-purple-200/80">
                  <span>
                    Learners{' '}
                    <strong className="font-mono text-white">
                      {learnerBreakdown.list.length}
                    </strong>
                  </span>
                  <span>
                    Average{' '}
                    <strong className="font-mono text-white">
                      {avgSessionMins}m
                    </strong>
                  </span>
                  <span>
                    Total{' '}
                    <strong className="font-mono text-white">
                      {totalMinutesLogged}m
                    </strong>
                  </span>
                </div>
              </div>

              {learnerBreakdown.list.length === 0 ? (
                <p className="py-6 text-center text-xs text-purple-200/70">
                  No learner session minutes logged yet.
                </p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {learnerBreakdown.list.slice(0, 3).map((item) => {
                    const widthPct = Math.max(
                      18,
                      Math.round((item.minutes / learnerBreakdown.maxMins) * 100)
                    );
                    return (
                      <div
                        key={item.name}
                        className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#160E24]/70 px-3 py-2.5"
                      >
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-purple-500/30 font-display text-xs font-bold text-white">
                          {item.name
                            .split(' ')
                            .map((n) => n[0])
                            .join('')
                            .slice(0, 2)}
                        </div>
                        <div className="w-28 shrink-0">
                          <p className="truncate text-xs font-semibold text-white">
                            {item.name}
                          </p>
                          <p className="font-mono text-[10px] text-purple-200/65">
                            {item.role}
                          </p>
                        </div>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                          <div
                            style={{ width: `${widthPct}%` }}
                            className="h-full rounded-full bg-gradient-to-r from-purple-500 via-violet-400 to-white"
                          />
                        </div>
                        <span className="font-mono text-xs font-semibold text-white tabular-nums shrink-0">
                          {item.minutes}m
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Card: Teach vs Learn Ratio */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-sky-300" />
                  <h2 className="font-display text-sm font-semibold text-white">
                    Teach to learn ratio
                  </h2>
                </div>
                <span className="text-[11px] text-purple-200/75">
                  Peer mentoring vs. learning share
                </span>
              </div>

              <div className="mt-3 space-y-2.5">
                {teachLearnPeers.map(({ member, teachPct, learnPct }) => (
                  <div
                    key={member.id}
                    className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#160E24]/70 px-3 py-2.5"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-500/25 font-display text-xs font-bold text-white">
                      {member.name
                        .split(' ')
                        .map((n) => n[0])
                        .join('')
                        .slice(0, 2)}
                    </div>
                    <div className="w-28 shrink-0">
                      <p className="truncate text-xs font-semibold text-white">
                        {member.name}
                      </p>
                      <p className="font-mono text-[10px] text-purple-200/65">
                        {member.enrollmentId}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-purple-200 tabular-nums shrink-0">
                      {teachPct}%
                    </span>
                    <div className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                      <div
                        style={{ width: `${teachPct}%` }}
                        className="h-full bg-purple-400"
                      />
                      <div
                        style={{ width: `${learnPct}%` }}
                        className="h-full bg-white/85"
                      />
                    </div>
                    <span className="font-mono text-xs text-white tabular-nums shrink-0">
                      {learnPct}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {bookingFeedback && (
            <div
              role="alert"
              className={`flex items-start gap-2.5 rounded-xl border p-4 text-sm ${
                bookingFeedback.type === 'success'
                  ? 'border-emerald-400/40 bg-emerald-950/60 text-emerald-100'
                  : 'border-rose-400/40 bg-rose-950/60 text-rose-100'
              }`}
            >
              {bookingFeedback.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{bookingFeedback.message}</span>
            </div>
          )}

          {/* Row 3: Needs Attention + Publish Skill Offer + Your Offers & Slots */}
          <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Create Skill Offer Builder (7 cols) */}
            <div
              id="create-offer-panel"
              className="rounded-2xl border border-white/10 bg-white/[0.06] p-6 lg:col-span-7"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-white">
                    Publish a New Skill Offer
                  </h2>
                  <p className="text-xs text-purple-200/70">
                    Requires title (1–60 chars), valid cost/duration, and at least 1 future slot within 7 days
                  </p>
                </div>
                <GraduationCap className="h-5 w-5 text-purple-300" />
              </div>

              <form onSubmit={handleSubmitOffer} className="mt-4 space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="offer-title"
                      className="block text-xs font-semibold text-purple-100"
                    >
                      Skill Title (1–60 chars)
                    </label>
                    <input
                      id="offer-title"
                      type="text"
                      maxLength={60}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. TypeScript Debugging Workshop"
                      className="mt-1 h-10 w-full rounded-xl border border-white/15 bg-[#120A20] px-3 text-sm text-white placeholder:text-purple-200/40 focus:border-purple-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="offer-category"
                      className="block text-xs font-semibold text-purple-100"
                    >
                      Category
                    </label>
                    <select
                      id="offer-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as SkillCategory)}
                      className="mt-1 h-10 w-full rounded-xl border border-white/15 bg-[#120A20] px-3 text-sm text-white focus:border-purple-400 focus:outline-none"
                    >
                      {SKILL_CATEGORIES.map((c) => (
                        <option key={c} value={c} className="bg-[#120A20] text-white">
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="offer-level"
                      className="block text-xs font-semibold text-purple-100"
                    >
                      Level
                    </label>
                    <select
                      id="offer-level"
                      value={level}
                      onChange={(e) => setLevel(e.target.value as SkillLevel)}
                      className="mt-1 h-10 w-full rounded-xl border border-white/15 bg-[#120A20] px-3 text-sm text-white focus:border-purple-400 focus:outline-none"
                    >
                      {SKILL_LEVELS.map((l) => (
                        <option key={l} value={l} className="bg-[#120A20] text-white">
                          {l}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="offer-duration"
                      className="block text-xs font-semibold text-purple-100"
                    >
                      Duration
                    </label>
                    <select
                      id="offer-duration"
                      value={duration}
                      onChange={(e) =>
                        setDuration(Number(e.target.value) as SessionDuration)
                      }
                      className="mt-1 h-10 w-full rounded-xl border border-white/15 bg-[#120A20] px-3 text-sm text-white focus:border-purple-400 focus:outline-none"
                    >
                      <option value={30} className="bg-[#120A20] text-white">
                        30 minutes
                      </option>
                      <option value={60} className="bg-[#120A20] text-white">
                        60 minutes
                      </option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="offer-cost"
                      className="block text-xs font-semibold text-purple-100"
                    >
                      Credit Cost
                    </label>
                    <select
                      id="offer-cost"
                      value={cost}
                      onChange={(e) => setCost(Number(e.target.value))}
                      className="mt-1 h-10 w-full rounded-xl border border-white/15 bg-[#120A20] px-3 text-sm text-white focus:border-purple-400 focus:outline-none"
                    >
                      {[250, 500, 750, 1000, 1500].map((c) => (
                        <option key={c} value={c} className="bg-[#120A20] text-white">
                          {c.toLocaleString()} credits
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="offer-desc"
                    className="block text-xs font-semibold text-purple-100"
                  >
                    Session Summary (optional)
                  </label>
                  <input
                    id="offer-desc"
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Topics covered during this peer session..."
                    className="mt-1 h-10 w-full rounded-xl border border-white/15 bg-[#120A20] px-3 text-sm text-white placeholder:text-purple-200/40 focus:border-purple-400 focus:outline-none"
                  />
                </div>

                <div className="space-y-2 border-t border-white/10 pt-3">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="slot-datetime"
                      className="text-xs font-semibold text-purple-100"
                    >
                      Time Slots ({draftSlots.length} added)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleAddQuickSlot(1)}
                        className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-purple-100 hover:bg-white/20"
                      >
                        +1h
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddQuickSlot(5)}
                        className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-purple-100 hover:bg-white/20"
                      >
                        +5h
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddQuickSlot(24)}
                        className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-purple-100 hover:bg-white/20"
                      >
                        +1 day
                      </button>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <input
                      id="slot-datetime"
                      type="datetime-local"
                      value={slotInput}
                      onChange={(e) => setSlotInput(e.target.value)}
                      className="h-10 min-w-0 flex-1 rounded-xl border border-white/15 bg-[#120A20] px-3 text-sm text-white focus:border-purple-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddDraftSlot()}
                      className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Slot
                    </button>
                  </div>

                  {draftSlots.length > 0 && (
                    <ul className="divide-y divide-white/10 rounded-xl border border-white/10 bg-[#140B22]">
                      {draftSlots.map((iso) => (
                        <li
                          key={iso}
                          className="flex items-center justify-between px-3 py-2 text-xs text-purple-100"
                        >
                          <span>{formatDateTime(iso)}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftSlots((prev) => prev.filter((s) => s !== iso))
                            }
                            aria-label={`Remove slot ${formatDateTime(iso)}`}
                            className="text-rose-400 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {formFeedback && (
                  <div
                    role="alert"
                    className={`flex items-start gap-2 rounded-xl border p-3 text-xs font-medium ${
                      formFeedback.type === 'success'
                        ? 'border-emerald-400/40 bg-emerald-950/60 text-emerald-100'
                        : 'border-rose-400/40 bg-rose-950/60 text-rose-100'
                    }`}
                  >
                    {formFeedback.type === 'success' ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    ) : (
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    )}
                    <span>{formFeedback.message}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full rounded-xl bg-gradient-to-r from-purple-500 to-sky-500 px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95"
                >
                  Publish Skill Offer
                </button>
              </form>
            </div>

            {/* Right Column: Needs Attention Queue + Your Offers & Open Slots (5 cols) */}
            <div className="space-y-4 lg:col-span-5">
              {/* Needs Attention */}
              <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-5">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div>
                    <h2 className="font-display text-sm font-semibold text-white">
                      Needs Attention ({readyToCompleteCount} ready)
                    </h2>
                    <p className="text-[11px] text-purple-200/70">
                      Credits release only after scheduled start time
                    </p>
                  </div>
                  <span className="font-mono text-xs text-purple-200 tabular-nums">
                    {pendingBooked.length} pending
                  </span>
                </div>

                {pendingBooked.length === 0 ? (
                  <p className="py-5 text-center text-xs text-purple-200/70">
                    No pending booked sessions waiting on your desk.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    {pendingBooked.map((b) => {
                      const offer = state.offers.find((o) => o.id === b.offerId);
                      const learner = state.members.find(
                        (m) => m.id === b.learnerId
                      );
                      const canComplete =
                        now.getTime() >= new Date(b.startsAt).getTime();

                      return (
                        <div
                          key={b.id}
                          className="flex items-center justify-between gap-2.5 rounded-xl border border-white/10 bg-[#140C22]/80 p-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-white">
                              {offer?.title} · {learner?.name}
                            </p>
                            <p className="mt-0.5 text-[11px] text-purple-200/70">
                              {formatRelativeFromNow(b.startsAt, now)} ·{' '}
                              <span className="font-mono">{b.id}</span>
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleComplete(b.id)}
                            className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                              canComplete
                                ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                                : 'border border-white/15 bg-white/10 text-purple-100 hover:bg-white/20'
                            }`}
                          >
                            Complete (+{b.cost.toLocaleString()})
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Your Offers & Add Slot */}
              <div
                id="mentor-offers-panel"
                className="rounded-2xl border border-white/10 bg-white/[0.06] p-5"
              >
                <h2 className="font-display text-base font-semibold text-white">
                  Your Offers &amp; Open Slots ({mentorOffers.length})
                </h2>

                {mentorOffers.length === 0 ? (
                  <p className="mt-4 text-xs text-purple-200/70">
                    No matching skill offers found.
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {mentorOffers.map((offer) => {
                      const openCount = getOpenSlotsForOffer(
                        state,
                        offer.id,
                        now
                      ).length;
                      const rating = getOfferAverageRating(state, offer.id);
                      const pct = Math.min(100, Math.round((openCount / 5) * 100));

                      return (
                        <div
                          key={offer.id}
                          className="space-y-2 rounded-xl border border-white/10 bg-[#140B22]/90 p-3.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-xs font-semibold text-white">
                                {offer.title}
                              </p>
                              <p className="text-[11px] text-purple-200/70">
                                {offer.category} · {offer.duration}m ·{' '}
                                {offer.cost.toLocaleString()} credits
                                {rating.average !== null
                                  ? ` · ${rating.average.toFixed(1)} ★`
                                  : ''}
                              </p>
                            </div>
                            <span className="font-mono text-xs font-bold text-purple-100 tabular-nums">
                              {openCount} open
                            </span>
                          </div>

                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                            <div
                              style={{ width: `${pct}%` }}
                              className="h-full rounded-full bg-gradient-to-r from-purple-400 to-sky-400"
                            />
                          </div>

                          <div className="flex items-center gap-2 pt-1">
                            <input
                              type="datetime-local"
                              aria-label={`Add slot to ${offer.title}`}
                              value={extraSlotInputs[offer.id] ?? ''}
                              onChange={(e) =>
                                setExtraSlotInputs((prev) => ({
                                  ...prev,
                                  [offer.id]: e.target.value,
                                }))
                              }
                              className="h-8 min-w-0 flex-1 rounded-lg border border-white/15 bg-[#0D0617] px-2 text-xs text-white focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddExtraSlot(offer.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/20 whitespace-nowrap shrink-0"
                            >
                              <CalendarPlus className="h-3.5 w-3.5" />
                              Add
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Bottom Full-Width Register: Bookings on Your Offers */}
          <section
            id="mentor-bookings-panel"
            className="rounded-2xl border border-white/10 bg-white/[0.06]"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div>
                <h2 className="font-display text-base font-semibold text-white">
                  Bookings on Your Offers
                </h2>
                <p className="text-xs text-purple-200/70">
                  Sorted chronologically by scheduled start time
                </p>
              </div>
              <span className="font-mono text-xs text-purple-200 tabular-nums">
                {mentorBookings.length} total
              </span>
            </div>

            {mentorBookings.length === 0 ? (
              <div className="p-8 text-center text-sm text-purple-200/70">
                No learner bookings on your offers yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/10 text-xs font-medium text-purple-200/75">
                      <th className="py-3 pl-5 pr-3">Booking</th>
                      <th className="py-3 px-3">Learner</th>
                      <th className="py-3 px-3">Schedule</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 pl-3 pr-5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {mentorBookings.map((booking) => {
                      const offer = state.offers.find(
                        (o) => o.id === booking.offerId
                      );
                      const learner = state.members.find(
                        (m) => m.id === booking.learnerId
                      );
                      const hasStarted =
                        now.getTime() >= new Date(booking.startsAt).getTime();

                      return (
                        <tr key={booking.id} className="hover:bg-white/[0.03]">
                          <td className="py-3 pl-5 pr-3">
                            <p className="font-mono text-xs font-semibold text-white">
                              {booking.id}
                            </p>
                            <p className="text-xs text-purple-200/70">
                              {offer?.title}
                            </p>
                          </td>
                          <td className="py-3 px-3 text-xs font-medium text-white">
                            {learner?.name}
                          </td>
                          <td className="py-3 px-3 text-xs text-purple-200/80">
                            {formatTimeRange(booking.startsAt, booking.duration)}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-semibold ${
                                booking.status === 'Booked'
                                  ? 'text-sky-300'
                                  : booking.status === 'Completed'
                                  ? 'text-emerald-300'
                                  : 'text-rose-300'
                              }`}
                            >
                              {booking.status === 'Completed' && (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              )}
                              {booking.status === 'Cancelled' && (
                                <XCircle className="h-3.5 w-3.5" />
                              )}
                              {booking.status}
                            </span>
                          </td>
                          <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                            {booking.status === 'Booked' ? (
                              <button
                                type="button"
                                onClick={() => handleComplete(booking.id)}
                                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                                  hasStarted
                                    ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                                    : 'border border-white/15 bg-white/10 text-purple-100 hover:bg-white/20'
                                }`}
                              >
                                Mark Completed
                              </button>
                            ) : booking.status === 'Completed' ? (
                              <span className="font-mono text-xs font-semibold text-emerald-300 tabular-nums">
                                +{booking.cost.toLocaleString()} credits
                              </span>
                            ) : (
                              <span className="text-xs text-purple-200/50">
                                Blocked
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
