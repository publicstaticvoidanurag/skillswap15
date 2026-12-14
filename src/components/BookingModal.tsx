import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Clock,
  X,
} from 'lucide-react';
import {
  ActionResult,
  Booking,
  Offer,
  SkillSwapState,
} from '../types/skillswap';
import {
  getAllSlotsForOffer,
  getMemberBalance,
  isSlotTaken,
  MAX_ACTIVE_BOOKINGS,
  TWO_HOURS_MS,
} from '../engine/skillSwapEngine';
import { formatRelativeFromNow, formatTimeRange } from '../utils/formatters';

interface BookingModalProps {
  offer: Offer | null;
  state: SkillSwapState;
  onClose: () => void;
  onBookSlot: (slotId: string) => ActionResult<Booking>;
  onGoToSessions: () => void;
}

export function BookingModal({
  offer,
  state,
  onClose,
  onBookSlot,
  onGoToSessions,
}: BookingModalProps) {
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
    bookingId?: string;
  } | null>(null);

  useEffect(() => {
    if (!offer) return;
    const allSlots = getAllSlotsForOffer(state, offer.id);
    const nowMs = Date.now();
    const firstAvailable = allSlots.find(
      (s) =>
        new Date(s.startsAt).getTime() > nowMs && !isSlotTaken(state, s.id)
    );
    setSelectedSlotId(firstAvailable?.id ?? allSlots[0]?.id ?? null);
    setFeedback(null);
  }, [offer?.id, state.activeMemberId]);

  useEffect(() => {
    if (!offer) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [offer, onClose]);

  if (!offer) return null;

  const now = new Date();
  const nowMs = now.getTime();
  const mentor = state.members.find((m) => m.id === offer.mentorId);
  const allSlots = getAllSlotsForOffer(state, offer.id);
  const activeLearnerId = state.activeMemberId;
  const currentBalance = getMemberBalance(state, activeLearnerId);
  const activeBookingsCount = state.bookings.filter(
    (b) => b.learnerId === activeLearnerId && b.status === 'Booked'
  ).length;
  const isOwnOffer = offer.mentorId === activeLearnerId;
  const openSlotsCount = allSlots.filter(
    (s) => new Date(s.startsAt).getTime() > nowMs && !isSlotTaken(state, s.id)
  ).length;
  const isFullyBooked = openSlotsCount === 0;

  const handleConfirm = () => {
    if (!selectedSlotId) {
      setFeedback({
        type: 'error',
        message: 'Please choose a time slot before confirming.',
      });
      return;
    }
    const result = onBookSlot(selectedSlotId);
    if (result.ok) {
      setFeedback({
        type: 'success',
        message: result.message,
        bookingId: result.data?.id,
      });
    } else {
      setFeedback({
        type: 'error',
        message: result.message,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {offer.category} · {offer.level} · {offer.duration} min
            </p>
            <h2
              id="booking-modal-title"
              className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-slate-50"
            >
              {offer.title}
            </h2>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
              Mentor: <span className="font-medium">{mentor?.name ?? offer.mentorId}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5">
          {/* Wallet & booking limit summary */}
          <div className="grid grid-cols-3 gap-3 border-b border-slate-200 pb-4 text-sm dark:border-slate-800">
            <div>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                Session Cost
              </span>
              <span className="font-mono text-base font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                {offer.cost.toLocaleString()} credit{offer.cost === 1 ? '' : 's'}
              </span>
            </div>
            <div>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                Your Balance
              </span>
              <span
                className={`font-mono text-base font-semibold tabular-nums ${
                  currentBalance < offer.cost
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {currentBalance.toLocaleString()} credits
              </span>
            </div>
            <div>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                Active Bookings
              </span>
              <span
                className={`font-mono text-base font-semibold tabular-nums ${
                  activeBookingsCount >= MAX_ACTIVE_BOOKINGS
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {activeBookingsCount} / {MAX_ACTIVE_BOOKINGS}
              </span>
            </div>
          </div>

          {isFullyBooked && (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900 dark:border-red-800/80 dark:bg-red-950/40 dark:text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Fully Booked — no open future time slots are available for this offer right now.
              </span>
            </div>
          )}

          {isOwnOffer && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800/80 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                You are the mentor for this skill offer. Self-booking is blocked.
              </span>
            </div>
          )}

          {/* Slot picker */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Select a Time Slot
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                1 learner per slot
              </span>
            </div>

            {allSlots.length === 0 ? (
              <p className="rounded-lg border border-slate-200 p-4 text-sm text-slate-600 dark:border-slate-800 dark:text-slate-400">
                No time slots are scheduled for this offer yet.
              </p>
            ) : (
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {allSlots.map((slot) => {
                  const startMs = new Date(slot.startsAt).getTime();
                  const isPast = startMs <= nowMs;
                  const taken = isSlotTaken(state, slot.id);
                  const withinTwoHours = startMs - nowMs < TWO_HOURS_MS;
                  const isSelected = selectedSlotId === slot.id;

                  let statusText = 'Available';
                  let statusTone = 'text-emerald-700 dark:text-emerald-400';
                  if (isPast) {
                    statusText = 'Past';
                    statusTone = 'text-slate-500 dark:text-slate-400';
                  } else if (taken) {
                    statusText = 'Taken';
                    statusTone = 'text-red-600 dark:text-red-400';
                  }

                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => {
                        setSelectedSlotId(slot.id);
                        setFeedback(null);
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors duration-150 ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/40'
                          : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                          <CalendarClock className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                          <span className="truncate">
                            {formatTimeRange(slot.startsAt, offer.duration)}
                          </span>
                        </div>
                        <p className="mt-0.5 pl-6 text-xs text-slate-500 dark:text-slate-400">
                          {formatRelativeFromNow(slot.startsAt, now)}
                          {!isPast && !taken && (
                            <>
                              {' · '}
                              {withinTwoHours
                                ? 'Under 2h: 50% refund if cancelled'
                                : '2h+ away: 100% refund if cancelled'}
                            </>
                          )}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold whitespace-nowrap shrink-0 ${statusTone}`}
                      >
                        {statusText}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {feedback && (
            <div
              role="alert"
              className={`flex items-start gap-2.5 rounded-lg border p-3.5 text-sm ${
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
              <div className="space-y-1">
                <p className="font-medium">{feedback.message}</p>
                {feedback.bookingId && (
                  <p className="font-mono text-xs">
                    Booking Reference: <strong>{feedback.bookingId}</strong>
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Clock className="h-3.5 w-3.5" />
            <span>2-hour rule applies to cancellations</span>
          </div>
          <div className="flex items-center gap-2.5">
            {feedback?.type === 'success' ? (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Keep Browsing
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToSessions();
                  }}
                  className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  View in My Sessions
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={!selectedSlotId || isFullyBooked}
                  className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {isFullyBooked
                    ? 'Fully Booked'
                    : `Confirm Booking (${offer.cost.toLocaleString()} credits)`}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
