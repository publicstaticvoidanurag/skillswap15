import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  List,
  Star,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { ActionResult, BookingStatus, SkillSwapState } from '../types/skillswap';
import {
  getMemberBalance,
  MAX_ACTIVE_BOOKINGS,
  previewCancellationRefund,
} from '../engine/skillSwapEngine';
import { formatRelativeFromNow, formatTimeRange } from '../utils/formatters';
import { SkillSwap3DViewport } from './three/SkillSwap3DViewport';

interface MySessionsViewProps {
  state: SkillSwapState;
  onCancelBooking: (
    bookingId: string
  ) => ActionResult<{ refund: number; isFullRefund: boolean }>;
  onRateBooking: (bookingId: string, score: number) => ActionResult<unknown>;
  onBrowseMarketplace: () => void;
}

export function MySessionsView({
  state,
  onCancelBooking,
  onRateBooking,
  onBrowseMarketplace,
}: MySessionsViewProps) {
  const [viewMode, setViewMode] = useState<'timeline' | 'calendar'>('timeline');
  const [statusFilter, setStatusFilter] = useState<'All' | BookingStatus>('All');
  const [selectedScores, setSelectedScores] = useState<Record<string, number>>({});
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    setFeedback(null);
  }, [state.activeMemberId]);

  const now = new Date();
  const activeMember = state.members.find((m) => m.id === state.activeMemberId);
  const balance = getMemberBalance(state, state.activeMemberId);

  const learnerBookings = useMemo(() => {
    return state.bookings
      .filter((b) => b.learnerId === state.activeMemberId)
      .sort(
        (a, b) =>
          new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()
      );
  }, [state.bookings, state.activeMemberId]);

  const filteredBookings = useMemo(() => {
    if (statusFilter === 'All') return learnerBookings;
    return learnerBookings.filter((b) => b.status === statusFilter);
  }, [learnerBookings, statusFilter]);

  const activeCount = learnerBookings.filter((b) => b.status === 'Booked').length;
  const completedCount = learnerBookings.filter(
    (b) => b.status === 'Completed'
  ).length;
  const cancelledCount = learnerBookings.filter(
    (b) => b.status === 'Cancelled'
  ).length;

  const upcomingGroupedByDay = useMemo(() => {
    const groups: Record<string, typeof learnerBookings> = {};
    for (const b of learnerBookings.filter((item) => item.status === 'Booked')) {
      const dayKey = new Date(b.startsAt).toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
      });
      if (!groups[dayKey]) groups[dayKey] = [];
      groups[dayKey].push(b);
    }
    return Object.entries(groups);
  }, [learnerBookings]);

  const handleCancel = (bookingId: string) => {
    const result = onCancelBooking(bookingId);
    setFeedback({
      type: result.ok ? 'success' : 'error',
      message: result.message,
    });
  };

  const handleRate = (bookingId: string) => {
    const score = selectedScores[bookingId] ?? 5;
    const result = onRateBooking(bookingId, score);
    setFeedback({
      type: result.ok ? 'success' : 'error',
      message: result.message,
    });
  };

  return (
    /* Yuj-inspired Warm Ivory Editorial Canvas + Luminous 3D Peer Exchange Hero + Right Policy Rail */
    <div className="rounded-3xl border border-stone-200 bg-[#FAF9F6] p-5 text-slate-900 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Editorial Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBrowseMarketplace}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition-colors hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Marketplace
        </button>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          Student: <strong className="text-slate-800 dark:text-slate-200">{activeMember?.name}</strong> ·{' '}
          <span className="font-mono">{activeMember?.enrollmentId}</span>
        </p>
      </div>

      {/* Main 12-Col Editorial Split: Left 3D Stage & Timeline (8 cols) + Right Policy & Summary Rail (4 cols) */}
      <div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Editorial Column */}
        <div className="space-y-6 lg:col-span-8">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl dark:text-white">
              My Sessions &amp; Peer Exchange Timeline
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
              Manage your active bookings, test the 2-hour refund policy, and submit one-time ratings on completed mentoring sessions.
            </p>
          </div>

          {/* Luminous 3D Split Card Banner (mirrors Yuj UI/UX glowing neon 3D artwork) */}
          <div className="overflow-hidden rounded-2xl border border-indigo-950/30 bg-gradient-to-r from-[#1A0E36] via-[#131942] to-[#08243E] shadow-lg">
            <SkillSwap3DViewport
              variant="sessions-bridge"
              label="3D Peer Exchange Bridge"
              sublabel={`${activeCount} active · ${completedCount} completed · ${cancelledCount} cancelled`}
              interactiveHint="Drag to inspect 3D exchange arc"
              className="h-60 w-full sm:h-68"
            />
          </div>

          {/* Interactive Timeline / Calendar Switcher & Filters */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 p-1 dark:border-slate-800 dark:bg-slate-950">
                {(['All', 'Booked', 'Completed', 'Cancelled'] as const).map(
                  (status) => {
                    const count =
                      status === 'All'
                        ? learnerBookings.length
                        : learnerBookings.filter((b) => b.status === status).length;
                    return (
                      <button
                        key={status}
                        type="button"
                        onClick={() => {
                          setViewMode('timeline');
                          setStatusFilter(status);
                        }}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          viewMode === 'timeline' && statusFilter === status
                            ? 'bg-slate-950 text-white dark:bg-indigo-600'
                            : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
                        }`}
                      >
                        {status} ({count})
                      </button>
                    );
                  }
                )}
              </div>

              <div className="flex items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 p-1 dark:border-slate-800 dark:bg-slate-950">
                <button
                  type="button"
                  onClick={() => setViewMode('timeline')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    viewMode === 'timeline'
                      ? 'bg-slate-950 text-white dark:bg-indigo-600'
                      : 'text-slate-600 hover:text-slate-950 dark:text-slate-300'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  Timeline
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('calendar')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    viewMode === 'calendar'
                      ? 'bg-slate-950 text-white dark:bg-indigo-600'
                      : 'text-slate-600 hover:text-slate-950 dark:text-slate-300'
                  }`}
                >
                  <Calendar className="h-3.5 w-3.5" />
                  Schedule
                </button>
              </div>
            </div>

            {feedback && (
              <div
                role="alert"
                className={`mt-4 flex items-start gap-2.5 rounded-xl border p-3.5 text-sm ${
                  feedback.type === 'success'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200'
                }`}
              >
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{feedback.message}</span>
              </div>
            )}

            {viewMode === 'calendar' ? (
              <div className="mt-5">
                <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                  Upcoming Booked Schedule
                </h2>
                {upcomingGroupedByDay.length === 0 ? (
                  <div className="mt-4 rounded-xl border border-stone-200 p-8 text-center dark:border-slate-800">
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      No upcoming booked sessions on your schedule.
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 space-y-4">
                    {upcomingGroupedByDay.map(([dayLabel, items]) => (
                      <div key={dayLabel} className="space-y-2">
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          {dayLabel}
                        </p>
                        <div className="divide-y divide-stone-200 rounded-xl border border-stone-200 dark:divide-slate-800 dark:border-slate-800">
                          {items.map((b) => {
                            const offer = state.offers.find(
                              (o) => o.id === b.offerId
                            );
                            const mentor = state.members.find(
                              (m) => m.id === b.mentorId
                            );
                            return (
                              <div
                                key={b.id}
                                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                              >
                                <div>
                                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                                    {offer?.title}{' '}
                                    <span className="font-mono text-xs font-normal text-slate-500">
                                      ({b.id})
                                    </span>
                                  </p>
                                  <p className="text-xs text-slate-500 dark:text-slate-400">
                                    {formatTimeRange(b.startsAt, b.duration)} · Mentor:{' '}
                                    {mentor?.name}
                                  </p>
                                </div>
                                <span className="font-mono text-xs font-bold text-indigo-700 tabular-nums dark:text-indigo-400">
                                  {b.cost.toLocaleString()} credits
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : filteredBookings.length === 0 ? (
              <div className="mt-6 rounded-xl border border-stone-200 p-10 text-center dark:border-slate-800">
                <p className="font-display text-lg font-bold text-slate-950 dark:text-slate-100">
                  No {statusFilter === 'All' ? '' : statusFilter.toLowerCase()}{' '}
                  sessions yet
                </p>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Pick a peer skill offer from the Marketplace to schedule your first session.
                </p>
                <button
                  type="button"
                  onClick={onBrowseMarketplace}
                  className="mt-4 rounded-full bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600"
                >
                  Browse Marketplace
                </button>
              </div>
            ) : (
              /* Vertical Activity Timeline */
              <div className="mt-6 space-y-4">
                {filteredBookings.map((booking, index) => {
                  const offer = state.offers.find((o) => o.id === booking.offerId);
                  const mentor = state.members.find((m) => m.id === booking.mentorId);
                  const existingRating = state.ratings.find(
                    (r) => r.bookingId === booking.id
                  );
                  const { refund, isFullRefund } = previewCancellationRefund(
                    booking,
                    now
                  );
                  const selectedScore = selectedScores[booking.id] ?? 5;
                  const isLast = index === filteredBookings.length - 1;

                  return (
                    <div key={booking.id} className="relative flex gap-4">
                      <div className="flex flex-col items-center">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${
                            booking.status === 'Booked'
                              ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                              : booking.status === 'Completed'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300'
                          }`}
                        >
                          {booking.status === 'Booked' && (
                            <Calendar className="h-4 w-4" />
                          )}
                          {booking.status === 'Completed' && (
                            <UserCheck className="h-4 w-4" />
                          )}
                          {booking.status === 'Cancelled' && (
                            <XCircle className="h-4 w-4" />
                          )}
                        </div>
                        {!isLast && (
                          <div className="my-1 w-px flex-1 bg-stone-200 dark:bg-slate-800" />
                        )}
                      </div>

                      <article className="mb-2 flex-1 rounded-2xl border border-stone-200 bg-[#FAF9F6] p-4 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-950/60">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                                {booking.id}
                              </span>
                              {' · '}
                              <span
                                className={`font-semibold ${
                                  booking.status === 'Booked'
                                    ? 'text-indigo-700 dark:text-indigo-400'
                                    : booking.status === 'Completed'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-red-700 dark:text-red-400'
                                }`}
                              >
                                {booking.status}
                              </span>
                              {' · '}
                              {offer?.category ?? 'Skill'} · {booking.duration} min
                            </p>
                            <h3 className="mt-1 font-display text-base font-bold text-slate-950 dark:text-white">
                              {offer?.title ?? 'Mentoring Session'}
                            </h3>
                            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                              Mentor: <strong>{mentor?.name}</strong> ·{' '}
                              {formatTimeRange(booking.startsAt, booking.duration)} (
                              {formatRelativeFromNow(booking.startsAt, now)})
                            </p>
                          </div>

                          <span className="font-mono text-sm font-bold text-slate-950 tabular-nums dark:text-white">
                            {booking.cost.toLocaleString()} credits
                          </span>
                        </div>

                        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-stone-200/80 pt-3 dark:border-slate-800">
                          {booking.status === 'Booked' && (
                            <>
                              <span className="text-xs text-slate-500 dark:text-slate-400">
                                {isFullRefund
                                  ? '2h+ before start: 100% refund'
                                  : 'Under 2h: 50% refund rounded down'}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCancel(booking.id)}
                                className="rounded-full border border-red-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 whitespace-nowrap shrink-0 dark:border-red-800 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/40"
                              >
                                Cancel Session (Refund {refund.toLocaleString()} credits)
                              </button>
                            </>
                          )}

                          {booking.status === 'Cancelled' && (
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              Refunded{' '}
                              <strong className="font-mono tabular-nums">
                                {(booking.refundAmount ?? 0).toLocaleString()}
                              </strong>{' '}
                              credits to wallet · Slot reopened
                            </span>
                          )}

                          {booking.status === 'Completed' && (
                            <div className="flex w-full flex-wrap items-center justify-between gap-3">
                              {existingRating ? (
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                  <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                                  Rated{' '}
                                  <span className="font-mono tabular-nums">
                                    {existingRating.score}/5
                                  </span>{' '}
                                  (One rating per session · Cancellation disabled)
                                </span>
                              ) : (
                                <>
                                  <div className="flex items-center gap-1">
                                    <span className="mr-1 text-xs text-slate-600 dark:text-slate-400">
                                      Rate session:
                                    </span>
                                    {[1, 2, 3, 4, 5].map((star) => (
                                      <button
                                        key={star}
                                        type="button"
                                        onClick={() =>
                                          setSelectedScores((prev) => ({
                                            ...prev,
                                            [booking.id]: star,
                                          }))
                                        }
                                        aria-label={`${star} star${
                                          star === 1 ? '' : 's'
                                        }`}
                                        className="p-0.5 transition-transform hover:scale-110"
                                      >
                                        <Star
                                          className={`h-4 w-4 ${
                                            star <= selectedScore
                                              ? 'fill-amber-500 text-amber-500'
                                              : 'text-slate-300 dark:text-slate-600'
                                          }`}
                                        />
                                      </button>
                                    ))}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleRate(booking.id)}
                                    className="rounded-full bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 whitespace-nowrap shrink-0"
                                  >
                                    Submit Rating
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </article>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Editorial Rail (mirrors Yuj "Related posts" warm peach highlight + clean list) */}
        <aside className="space-y-6 lg:col-span-4">
          <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
            Session Rules &amp; Quota
          </h2>

          {/* Warm Peach / Orange 3D-Elevated Policy Card (mirrors Yuj right-hand showcase card) */}
          <div className="overflow-hidden rounded-2xl border border-orange-200/80 bg-gradient-to-br from-[#FFF1E6] via-[#FFE5D0] to-[#FFD5B8] p-5 text-slate-950 shadow-sm dark:border-orange-900/50 dark:from-orange-950/50 dark:via-slate-900 dark:to-slate-900 dark:text-white">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-white/85 p-3.5 shadow-xs dark:bg-slate-950/75">
              <div>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Active Bookings
                </p>
                <p className="mt-0.5 font-mono text-xl font-bold tabular-nums">
                  {activeCount} / {MAX_ACTIVE_BOOKINGS}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Wallet Balance
                </p>
                <p className="mt-0.5 font-mono text-xl font-bold text-indigo-700 tabular-nums dark:text-indigo-400">
                  {balance.toLocaleString()}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2 text-xs text-slate-800 dark:text-slate-200">
              <p className="font-semibold">2-Hour Refund Guarantee</p>
              <p>
                Cancel <strong>2+ hours</strong> before start for a{' '}
                <strong>100% refund</strong>. Cancel under 2 hours for a{' '}
                <strong>50% refund</strong> rounded down (e.g. 750 → 375 credits).
              </p>
            </div>

            <button
              type="button"
              onClick={onBrowseMarketplace}
              className="mt-4 w-full rounded-full bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white transition-transform hover:-translate-y-0.5 hover:bg-slate-800 dark:bg-orange-500 dark:text-slate-950"
            >
              Book Another Session
            </button>
          </div>

          {/* Editorial Table-of-Contents Style Breakdown */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
              Session Breakdown
            </h3>
            <ol className="mt-3 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
              <li className="flex items-center justify-between border-b border-stone-100 pb-2 dark:border-slate-800">
                <span>1. Active Booked</span>
                <span className="font-mono font-bold tabular-nums">{activeCount}</span>
              </li>
              <li className="flex items-center justify-between border-b border-stone-100 pb-2 dark:border-slate-800">
                <span>2. Completed</span>
                <span className="font-mono font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                  {completedCount}
                </span>
              </li>
              <li className="flex items-center justify-between">
                <span>3. Cancelled &amp; Reopened</span>
                <span className="font-mono font-bold text-red-700 tabular-nums dark:text-red-400">
                  {cancelledCount}
                </span>
              </li>
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
