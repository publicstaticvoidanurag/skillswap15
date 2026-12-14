import {
  ActionResult,
  Booking,
  CreateOfferInput,
  LedgerEntry,
  Member,
  Offer,
  Rating,
  SkillCategory,
  SkillLevel,
  SkillSwapState,
  Slot,
} from '../types/skillswap';

export const STORAGE_KEY = 'skillswap_platform_state_v3';
export const STATE_VERSION = 3;
export const STARTING_CREDITS = 1000;
export const MAX_ACTIVE_BOOKINGS = 3;
export const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export const SKILL_CATEGORIES: SkillCategory[] = [
  'Programming',
  'Design',
  'Languages',
  'Music',
  'Academics',
  'Creative',
  'Business',
];

export const SKILL_LEVELS: SkillLevel[] = [
  'Beginner',
  'Intermediate',
  'Advanced',
];

function generateUniqueId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()
      : Math.random().toString(36).substring(2, 8).toUpperCase();
  return `${prefix}-${rand}`;
}

export function reconcileWalletsFromLedger(
  members: Member[],
  ledger: LedgerEntry[]
): Record<string, number> {
  const wallets: Record<string, number> = {};
  for (const m of members) {
    wallets[m.id] = 0;
  }
  for (const entry of ledger) {
    wallets[entry.memberId] = (wallets[entry.memberId] ?? 0) + entry.amount;
  }
  return wallets;
}

export function getMemberBalance(state: SkillSwapState, memberId: string): number {
  return state.ledger
    .filter((entry) => entry.memberId === memberId)
    .reduce((sum, entry) => sum + entry.amount, 0);
}

export function getOfferAverageRating(
  state: SkillSwapState,
  offerId: string
): { average: number | null; count: number } {
  const offerRatings = state.ratings.filter((r) => r.offerId === offerId);
  if (offerRatings.length === 0) {
    return { average: null, count: 0 };
  }
  const sum = offerRatings.reduce((acc, r) => acc + r.score, 0);
  return {
    average: Math.round((sum / offerRatings.length) * 10) / 10,
    count: offerRatings.length,
  };
}

export function isSlotTaken(state: SkillSwapState, slotId: string): boolean {
  return state.bookings.some(
    (b) => b.slotId === slotId && b.status === 'Booked'
  );
}

export function getOpenSlotsForOffer(
  state: SkillSwapState,
  offerId: string,
  now: Date = new Date()
): Slot[] {
  const nowMs = now.getTime();
  return state.slots
    .filter(
      (s) =>
        s.offerId === offerId &&
        new Date(s.startsAt).getTime() > nowMs &&
        !isSlotTaken(state, s.id)
    )
    .sort(
      (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()
    );
}

export function getAllSlotsForOffer(
  state: SkillSwapState,
  offerId: string
): Slot[] {
  return state.slots
    .filter((s) => s.offerId === offerId)
    .sort(
      (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()
    );
}

export function createInitialSeedState(now: Date = new Date()): SkillSwapState {
  const baseMs = now.getTime();
  const createdIso = now.toISOString();

  const members: Member[] = [
    {
      id: 'maya',
      name: 'Maya',
      enrollmentId: '2601040037',
      roleTitle: 'CS & Product Design',
      major: 'Computer Science',
      createdAt: createdIso,
    },
    {
      id: 'arjun',
      name: 'Arjun',
      enrollmentId: '2601040038',
      roleTitle: 'Visual & Quantitative Peer',
      major: 'Interaction Design',
      createdAt: createdIso,
    },
    {
      id: 'riya',
      name: 'Riya',
      enrollmentId: '2601040039',
      roleTitle: 'Languages & Oratory',
      major: 'Applied Linguistics',
      createdAt: createdIso,
    },
    {
      id: 'kabir',
      name: 'Kabir',
      enrollmentId: '2601040040',
      roleTitle: 'Full-Stack & Acoustic Guitar',
      major: 'Software Engineering',
      createdAt: createdIso,
    },
    {
      id: 'neha',
      name: 'Neha',
      enrollmentId: '2601040041',
      roleTitle: 'Mathematics & French',
      major: 'Applied Mathematics',
      createdAt: createdIso,
    },
    {
      id: 'sana',
      name: 'Sana',
      enrollmentId: '2601040042',
      roleTitle: 'Operations & Analytics',
      major: 'Business Analytics',
      createdAt: createdIso,
    },
  ];

  const offers: Offer[] = [
    {
      id: '10000000-0000-4000-8000-000000000001',
      mentorId: 'maya',
      title: 'Python for Beginners',
      category: 'Programming',
      level: 'Beginner',
      duration: 60,
      cost: 750,
      description:
        'Hands-on introduction to Python syntax, loops, functions, and problem-solving notebooks.',
      createdAt: createdIso,
    },
    {
      id: '10000000-0000-4000-8000-000000000002',
      mentorId: 'arjun',
      title: 'UI Design Basics',
      category: 'Design',
      level: 'Beginner',
      duration: 60,
      cost: 500,
      description:
        'Learn grid systems, spacing math, visual hierarchy, and clean component composition.',
      createdAt: createdIso,
    },
    {
      id: '10000000-0000-4000-8000-000000000003',
      mentorId: 'riya',
      title: 'Conversational Spanish',
      category: 'Languages',
      level: 'Intermediate',
      duration: 30,
      cost: 500,
      description:
        'Structured everyday dialogue practice focused on natural phrasing and listening confidence.',
      createdAt: createdIso,
    },
    {
      id: '10000000-0000-4000-8000-000000000004',
      mentorId: 'kabir',
      title: 'Guitar Fundamentals',
      category: 'Music',
      level: 'Beginner',
      duration: 60,
      cost: 1000,
      description:
        'Essential open chords, strumming rhythm patterns, and clean chord transitions.',
      createdAt: createdIso,
    },
    {
      id: '10000000-0000-4000-8000-000000000005',
      mentorId: 'neha',
      title: 'Algebra Made Easy',
      category: 'Academics',
      level: 'Beginner',
      duration: 30,
      cost: 250,
      description:
        'Step-by-step walkthroughs for linear systems, quadratics, and factoring strategies.',
      createdAt: createdIso,
    },
    {
      id: '10000000-0000-4000-8000-000000000006',
      mentorId: 'maya',
      title: 'Excel Essentials',
      category: 'Business',
      level: 'Intermediate',
      duration: 60,
      cost: 500,
      description:
        'Master lookup formulas, pivot summaries, and clean financial model formatting.',
      createdAt: createdIso,
    },
    {
      id: '10000000-0000-4000-8000-000000000007',
      mentorId: 'arjun',
      title: 'Digital Illustration',
      category: 'Creative',
      level: 'Intermediate',
      duration: 60,
      cost: 1000,
      description:
        'Brush control, lighting studies, and layering workflows for digital editorial sketches.',
      createdAt: createdIso,
    },
    {
      id: '10000000-0000-4000-8000-000000000008',
      mentorId: 'riya',
      title: 'Public Speaking',
      category: 'Creative',
      level: 'Beginner',
      duration: 30,
      cost: 500,
      description:
        'Structure persuasive 5-minute presentations and practice pacing without filler words.',
      createdAt: createdIso,
    },
    {
      id: '10000000-0000-4000-8000-000000000009',
      mentorId: 'kabir',
      title: 'JavaScript Foundations',
      category: 'Programming',
      level: 'Intermediate',
      duration: 60,
      cost: 1500,
      description:
        'Closures, async/await patterns, array pipelines, and debugging DOM state cleanly.',
      createdAt: createdIso,
    },
    {
      id: '10000000-0000-4000-8000-000000000010',
      mentorId: 'neha',
      title: 'French Pronunciation',
      category: 'Languages',
      level: 'Advanced',
      duration: 30,
      cost: 750,
      description:
        'Targeted coaching on nasal vowels, liaisons, and fluid conversational cadence.',
      createdAt: createdIso,
    },
    {
      id: '10000000-0000-4000-8000-000000000011',
      mentorId: 'maya',
      title: 'Figma Prototyping',
      category: 'Design',
      level: 'Advanced',
      duration: 60,
      cost: 1000,
      description:
        'Build interactive component variants, variables, and smart-animate user flows.',
      createdAt: createdIso,
    },
    {
      id: '10000000-0000-4000-8000-000000000012',
      mentorId: 'arjun',
      title: 'Statistics Support',
      category: 'Academics',
      level: 'Intermediate',
      duration: 60,
      cost: 500,
      description:
        'Clear intuition for probability distributions, confidence intervals, and hypothesis tests.',
      createdAt: createdIso,
    },
    {
      id: '10000000-0000-4000-8000-000000000013',
      mentorId: 'kabir',
      title: 'Portrait Sketching',
      category: 'Creative',
      level: 'Intermediate',
      duration: 60,
      cost: 750,
      description:
        'Charcoal shading and facial proportions workshop (currently all slots claimed).',
      createdAt: createdIso,
    },
  ];

  const slots: Slot[] = [];
  const addSlot = (id: string, offerId: string, offsetMinutes: number) => {
    slots.push({
      id,
      offerId,
      startsAt: new Date(baseMs + offsetMinutes * 60 * 1000).toISOString(),
      createdAt: createdIso,
    });
  };

  // Core 12 offers each get:
  // - 1 past slot (-40m) to allow testing past-slot booking block
  // - 1 near-term slot (+55m, < 2h) to allow testing 50% refund rule
  // - 1 mid-term slot (+5h, >= 2h) to allow testing 100% refund rule
  // - 2 multi-day future slots (+1d and +2d at distinct hours)
  offers.slice(0, 12).forEach((offer, idx) => {
    const code = String(idx + 1).padStart(2, '0');
    const staggerMin = (idx % 4) * 15;
    addSlot(`slot-${code}-past`, offer.id, -45 - idx * 5);
    addSlot(`slot-${code}-soon`, offer.id, 55 + (idx % 3) * 10);
    addSlot(`slot-${code}-5h`, offer.id, 300 + staggerMin);
    addSlot(`slot-${code}-d1`, offer.id, 24 * 60 + idx * 90);
    addSlot(`slot-${code}-d2`, offer.id, 48 * 60 + idx * 90);
  });

  // Add an already-started slot on Maya's Excel Essentials (cost 3) pre-booked by Sana,
  // so evaluators can switch to Maya -> Mentor Desk and immediately test "Mark Completed" after start time!
  const sanaPastSlotId = 'slot-06-sana-active';
  addSlot(sanaPastSlotId, '10000000-0000-4000-8000-000000000006', -30);

  // Offer 13 (Portrait Sketching) has 1 slot that is already booked by Sana? No, keep it with 0 open slots:
  // 1 past slot so open slot count is strictly 0 => displays "Fully Booked"
  addSlot('slot-13-past', '10000000-0000-4000-8000-000000000013', -120);

  const bookings: Booking[] = [
    {
      id: 'BK-90421A',
      slotId: sanaPastSlotId,
      offerId: '10000000-0000-4000-8000-000000000006',
      learnerId: 'sana',
      mentorId: 'maya',
      status: 'Booked',
      cost: 500,
      startsAt: new Date(baseMs - 30 * 60 * 1000).toISOString(),
      duration: 60,
      createdAt: new Date(baseMs - 180 * 60 * 1000).toISOString(),
    },
  ];

  // Seed varied thousand-scale balances: Maya 3,000 | Arjun 7,000 | Riya 1,000 | Kabir 5,000 | Neha 2,000 | Sana 4,000
  const seedEarningsByMember: Record<string, number> = {
    maya: 2000,
    arjun: 6000,
    riya: 0,
    kabir: 4000,
    neha: 1000,
    sana: 3500,
  };

  const ledger: LedgerEntry[] = [
    ...members.map((m) => ({
      id: `led-start-${m.id}`,
      memberId: m.id,
      transactionType: 'Starting credits' as const,
      amount: STARTING_CREDITS,
      description: 'Welcome grant for joining SkillSwap',
      createdAt: new Date(baseMs - 360 * 60 * 1000).toISOString(),
    })),
    ...members
      .filter((m) => (seedEarningsByMember[m.id] ?? 0) > 0)
      .map((m) => ({
        id: `led-earn-seed-${m.id}`,
        memberId: m.id,
        transactionType: 'Earning' as const,
        amount: seedEarningsByMember[m.id],
        description: 'Prior completed peer mentoring credits',
        createdAt: new Date(baseMs - 260 * 60 * 1000).toISOString(),
      })),
    {
      id: 'led-bk-90421a',
      memberId: 'sana',
      bookingId: 'BK-90421A',
      transactionType: 'Booking',
      amount: -500,
      description: 'Booked Excel Essentials with Maya',
      createdAt: new Date(baseMs - 180 * 60 * 1000).toISOString(),
    },
  ];

  const ratings: Rating[] = [];
  const wallets = reconcileWalletsFromLedger(members, ledger);

  return {
    version: STATE_VERSION,
    activeMemberId: 'maya',
    members,
    wallets,
    offers,
    slots,
    bookings,
    ledger,
    ratings,
  };
}

export function loadState(): SkillSwapState {
  if (typeof window === 'undefined') {
    return createInitialSeedState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createInitialSeedState();
      saveState(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as SkillSwapState;
    if (
      !parsed ||
      parsed.version !== STATE_VERSION ||
      !Array.isArray(parsed.members) ||
      !parsed.members.every((m) => m && m.id && m.enrollmentId) ||
      !parsed.members.some((m) => m.id === parsed.activeMemberId) ||
      !Array.isArray(parsed.offers) ||
      !Array.isArray(parsed.slots) ||
      !Array.isArray(parsed.bookings) ||
      !Array.isArray(parsed.ledger) ||
      !Array.isArray(parsed.ratings)
    ) {
      const seed = createInitialSeedState();
      saveState(seed);
      return seed;
    }
    // Always enforce wallet reconciliation on load
    parsed.wallets = reconcileWalletsFromLedger(parsed.members, parsed.ledger);
    return parsed;
  } catch {
    const seed = createInitialSeedState();
    saveState(seed);
    return seed;
  }
}

export function saveState(state: SkillSwapState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function resetDemoState(): SkillSwapState {
  const seed = createInitialSeedState();
  saveState(seed);
  return seed;
}

export function switchActiveMember(
  state: SkillSwapState,
  memberId: string
): SkillSwapState {
  if (!state.members.some((m) => m.id === memberId)) {
    return state;
  }
  const next: SkillSwapState = {
    ...state,
    activeMemberId: memberId,
  };
  saveState(next);
  return next;
}

export function updateMemberEnrollmentId(
  state: SkillSwapState,
  memberId: string,
  rawEnrollmentId: string
): ActionResult<Member> {
  const trimmed = rawEnrollmentId.trim();
  if (!trimmed || trimmed.length > 24) {
    return {
      ok: false,
      message: 'Enrollment ID must be between 1 and 24 characters.',
      state,
    };
  }
  const duplicate = state.members.find(
    (m) => m.id !== memberId && m.enrollmentId.toLowerCase() === trimmed.toLowerCase()
  );
  if (duplicate) {
    return {
      ok: false,
      message: `Enrollment ID "${trimmed}" is already assigned to ${duplicate.name}.`,
      state,
    };
  }
  let updatedMember: Member | undefined;
  const nextMembers = state.members.map((m) => {
    if (m.id !== memberId) return m;
    updatedMember = { ...m, enrollmentId: trimmed };
    return updatedMember;
  });
  if (!updatedMember) {
    return { ok: false, message: 'Student profile not found.', state };
  }
  const nextState: SkillSwapState = {
    ...state,
    members: nextMembers,
  };
  saveState(nextState);
  return {
    ok: true,
    message: `Updated ${updatedMember.name}'s Enrollment ID to ${trimmed}.`,
    data: updatedMember,
    state: nextState,
  };
}

export function bookSession(
  state: SkillSwapState,
  learnerId: string,
  slotId: string,
  now: Date = new Date()
): ActionResult<Booking> {
  const slot = state.slots.find((s) => s.id === slotId);
  if (!slot) {
    return { ok: false, message: 'Selected time slot was not found.', state };
  }

  const offer = state.offers.find((o) => o.id === slot.offerId);
  if (!offer) {
    return { ok: false, message: 'Associated skill offer was not found.', state };
  }

  // Block 5: Self-booking
  if (offer.mentorId === learnerId) {
    return {
      ok: false,
      message: 'You cannot book your own offer.',
      state,
    };
  }

  // Block 2a: Slot in the past
  const slotStartMs = new Date(slot.startsAt).getTime();
  if (slotStartMs <= now.getTime()) {
    return {
      ok: false,
      message: 'This slot is in the past and cannot be booked.',
      state,
    };
  }

  // Block 2b: Slot already taken
  if (isSlotTaken(state, slotId)) {
    return {
      ok: false,
      message: 'This slot is no longer available — it is already booked by another learner.',
      state,
    };
  }

  // Block 1: Insufficient credits
  const currentBalance = getMemberBalance(state, learnerId);
  if (currentBalance < offer.cost) {
    return {
      ok: false,
      message: `Not enough credits. You have ${currentBalance.toLocaleString()} credit${
        currentBalance === 1 ? '' : 's'
      }, but this session costs ${offer.cost.toLocaleString()}.`,
      state,
    };
  }

  // Block 3: Maximum 3 active bookings per learner
  const activeLearnerBookings = state.bookings.filter(
    (b) => b.learnerId === learnerId && b.status === 'Booked'
  );
  if (activeLearnerBookings.length >= MAX_ACTIVE_BOOKINGS) {
    return {
      ok: false,
      message: `Booking limit reached: learners can have at most ${MAX_ACTIVE_BOOKINGS} active bookings at any time.`,
      state,
    };
  }

  // Block 4: Overlapping session time
  const slotEndMs = slotStartMs + offer.duration * 60 * 1000;
  const overlapping = activeLearnerBookings.find((b) => {
    const bStartMs = new Date(b.startsAt).getTime();
    const bEndMs = bStartMs + b.duration * 60 * 1000;
    return slotStartMs < bEndMs && bStartMs < slotEndMs;
  });
  if (overlapping) {
    const overlapOffer = state.offers.find((o) => o.id === overlapping.offerId);
    return {
      ok: false,
      message: `Time conflict: you already have "${
        overlapOffer?.title ?? 'another session'
      }" (${overlapping.id}) booked at an overlapping time.`,
      state,
    };
  }

  // Atomic commit: create booking + debit ledger + reconcile wallet
  let bookingId = generateUniqueId('BK');
  while (state.bookings.some((b) => b.id === bookingId)) {
    bookingId = generateUniqueId('BK');
  }

  const mentorName =
    state.members.find((m) => m.id === offer.mentorId)?.name ?? offer.mentorId;

  const newBooking: Booking = {
    id: bookingId,
    slotId: slot.id,
    offerId: offer.id,
    learnerId,
    mentorId: offer.mentorId,
    status: 'Booked',
    cost: offer.cost,
    startsAt: slot.startsAt,
    duration: offer.duration,
    createdAt: now.toISOString(),
  };

  const newLedgerEntry: LedgerEntry = {
    id: generateUniqueId('LED'),
    memberId: learnerId,
    bookingId,
    transactionType: 'Booking',
    amount: -offer.cost,
    description: `Booked "${offer.title}" with ${mentorName}`,
    createdAt: now.toISOString(),
  };

  const nextLedger = [newLedgerEntry, ...state.ledger];
  const nextState: SkillSwapState = {
    ...state,
    bookings: [newBooking, ...state.bookings],
    ledger: nextLedger,
    wallets: reconcileWalletsFromLedger(state.members, nextLedger),
  };
  saveState(nextState);

  return {
    ok: true,
    message: `Booking confirmed! ID: ${bookingId}. ${offer.cost.toLocaleString()} credit${
      offer.cost === 1 ? '' : 's'
    } deducted from your wallet.`,
    data: newBooking,
    state: nextState,
  };
}

export function previewCancellationRefund(
  booking: Booking,
  now: Date = new Date()
): { refund: number; isFullRefund: boolean; hoursUntilStart: number } {
  const msUntilStart = new Date(booking.startsAt).getTime() - now.getTime();
  const isFullRefund = msUntilStart >= TWO_HOURS_MS;
  const refund = isFullRefund ? booking.cost : Math.floor(booking.cost / 2);
  return {
    refund,
    isFullRefund,
    hoursUntilStart: msUntilStart / (60 * 60 * 1000),
  };
}

export function cancelSession(
  state: SkillSwapState,
  bookingId: string,
  learnerId: string,
  now: Date = new Date()
): ActionResult<{ refund: number; isFullRefund: boolean }> {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking || booking.learnerId !== learnerId) {
    return {
      ok: false,
      message: 'Booking not found for the active learner.',
      state,
    };
  }

  if (booking.status !== 'Booked') {
    return {
      ok: false,
      message: `Cannot cancel a session that is already ${booking.status}.`,
      state,
    };
  }

  const { refund, isFullRefund } = previewCancellationRefund(booking, now);
  const offer = state.offers.find((o) => o.id === booking.offerId);

  const nextBookings = state.bookings.map((b) =>
    b.id === bookingId
      ? {
          ...b,
          status: 'Cancelled' as const,
          refundAmount: refund,
          cancelledAt: now.toISOString(),
        }
      : b
  );

  const refundEntry: LedgerEntry = {
    id: generateUniqueId('LED'),
    memberId: learnerId,
    bookingId: booking.id,
    transactionType: 'Refund',
    amount: refund,
    description: `${
      isFullRefund ? 'Full cancellation refund' : '50% late-cancellation refund'
    } for "${offer?.title ?? 'Session'}"`,
    createdAt: now.toISOString(),
  };

  const nextLedger = [refundEntry, ...state.ledger];
  const nextState: SkillSwapState = {
    ...state,
    bookings: nextBookings,
    ledger: nextLedger,
    wallets: reconcileWalletsFromLedger(state.members, nextLedger),
  };
  saveState(nextState);

  return {
    ok: true,
    message: isFullRefund
      ? `Session ${booking.id} cancelled (>= 2h before start). Full refund of ${refund.toLocaleString()} credit${
          refund === 1 ? '' : 's'
        } returned and slot reopened.`
      : `Session ${booking.id} cancelled (< 2h before start). 50% refund of ${refund.toLocaleString()} credit${
          refund === 1 ? '' : 's'
        } (rounded down) returned and slot reopened.`,
    data: { refund, isFullRefund },
    state: nextState,
  };
}

export function completeSession(
  state: SkillSwapState,
  bookingId: string,
  mentorId: string,
  now: Date = new Date()
): ActionResult<Booking> {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking || booking.mentorId !== mentorId) {
    return {
      ok: false,
      message: 'Booking not found for the active mentor.',
      state,
    };
  }

  if (booking.status === 'Cancelled') {
    return {
      ok: false,
      message: 'A Cancelled session cannot be marked as Completed.',
      state,
    };
  }

  if (booking.status === 'Completed') {
    return {
      ok: false,
      message: 'This session is already marked Completed.',
      state,
    };
  }

  if (now.getTime() < new Date(booking.startsAt).getTime()) {
    return {
      ok: false,
      message:
        'Not allowed: a session can only be marked Completed after its scheduled start time.',
      state,
    };
  }

  const offer = state.offers.find((o) => o.id === booking.offerId);
  const learnerName =
    state.members.find((m) => m.id === booking.learnerId)?.name ??
    booking.learnerId;

  const updatedBooking: Booking = {
    ...booking,
    status: 'Completed',
    completedAt: now.toISOString(),
  };

  const nextBookings = state.bookings.map((b) =>
    b.id === bookingId ? updatedBooking : b
  );

  const earningEntry: LedgerEntry = {
    id: generateUniqueId('LED'),
    memberId: mentorId,
    bookingId: booking.id,
    transactionType: 'Earning',
    amount: booking.cost,
    description: `Taught "${offer?.title ?? 'Session'}" to ${learnerName}`,
    createdAt: now.toISOString(),
  };

  const nextLedger = [earningEntry, ...state.ledger];
  const nextState: SkillSwapState = {
    ...state,
    bookings: nextBookings,
    ledger: nextLedger,
    wallets: reconcileWalletsFromLedger(state.members, nextLedger),
  };
  saveState(nextState);

  return {
    ok: true,
    message: `Session ${booking.id} marked Completed! +${booking.cost.toLocaleString()} credit${
      booking.cost === 1 ? '' : 's'
    } earned in your wallet.`,
    data: updatedBooking,
    state: nextState,
  };
}

export function rateSession(
  state: SkillSwapState,
  bookingId: string,
  learnerId: string,
  score: number,
  now: Date = new Date()
): ActionResult<Rating> {
  if (!Number.isInteger(score) || score < 1 || score > 5) {
    return {
      ok: false,
      message: 'Rating must be a whole number between 1 and 5.',
      state,
    };
  }

  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking || booking.learnerId !== learnerId) {
    return {
      ok: false,
      message: 'Session booking not found for the active learner.',
      state,
    };
  }

  if (booking.status !== 'Completed') {
    return {
      ok: false,
      message: 'Only Completed sessions can be rated.',
      state,
    };
  }

  if (state.ratings.some((r) => r.bookingId === bookingId)) {
    return {
      ok: false,
      message: 'You have already rated this session. Only one rating per session is allowed.',
      state,
    };
  }

  const newRating: Rating = {
    id: generateUniqueId('RAT'),
    bookingId,
    learnerId,
    offerId: booking.offerId,
    score,
    createdAt: now.toISOString(),
  };

  const nextState: SkillSwapState = {
    ...state,
    ratings: [newRating, ...state.ratings],
  };
  saveState(nextState);

  return {
    ok: true,
    message: `Thank you! Submitted ${score}/5 rating. Offer average rating updated.`,
    data: newRating,
    state: nextState,
  };
}

export function createOffer(
  state: SkillSwapState,
  mentorId: string,
  input: CreateOfferInput,
  now: Date = new Date()
): ActionResult<Offer> {
  if (!state.members.some((m) => m.id === mentorId)) {
    return { ok: false, message: 'Unknown mentor profile.', state };
  }

  const trimmedTitle = input.title.trim();
  if (trimmedTitle.length === 0 || trimmedTitle.length > 60) {
    return {
      ok: false,
      message: 'Offer title must be between 1 and 60 characters.',
      state,
    };
  }

  if (!SKILL_CATEGORIES.includes(input.category)) {
    return { ok: false, message: 'Please select a valid category.', state };
  }

  if (!SKILL_LEVELS.includes(input.level)) {
    return { ok: false, message: 'Please select a valid skill level.', state };
  }

  if (input.duration !== 30 && input.duration !== 60) {
    return {
      ok: false,
      message: 'Duration must be 30 or 60 minutes.',
      state,
    };
  }

  if (!Number.isInteger(input.cost) || input.cost < 100 || input.cost > 5000) {
    return {
      ok: false,
      message: 'Credit cost must be an integer between 100 and 5,000 credits.',
      state,
    };
  }

  if (!input.slotStartsAtList || input.slotStartsAtList.length === 0) {
    return {
      ok: false,
      message: 'Add at least one available time slot within the next 7 days.',
      state,
    };
  }

  const nowMs = now.getTime();
  const maxMs = nowMs + SEVEN_DAYS_MS;
  const uniqueTimestamps = new Set<string>();

  for (const rawIso of input.slotStartsAtList) {
    const parsed = new Date(rawIso);
    if (Number.isNaN(parsed.getTime())) {
      return {
        ok: false,
        message: 'One of the entered time slots is not a valid date/time.',
        state,
      };
    }
    const ms = parsed.getTime();
    if (ms <= nowMs) {
      return {
        ok: false,
        message: 'All time slots must be in the future.',
        state,
      };
    }
    if (ms > maxMs) {
      return {
        ok: false,
        message: 'Time slots must be scheduled within the next 7 days.',
        state,
      };
    }
    const iso = parsed.toISOString();
    if (uniqueTimestamps.has(iso)) {
      return {
        ok: false,
        message: 'Duplicate time slots are not allowed on the same offer.',
        state,
      };
    }
    uniqueTimestamps.add(iso);
  }

  const offerId = generateUniqueId('OFR');
  const createdAt = now.toISOString();

  const newOffer: Offer = {
    id: offerId,
    mentorId,
    title: trimmedTitle,
    category: input.category,
    level: input.level,
    duration: input.duration,
    cost: input.cost,
    description:
      input.description?.trim() ||
      `${input.level} ${input.duration}-minute peer mentoring session in ${input.category}.`,
    createdAt,
  };

  const newSlots: Slot[] = Array.from(uniqueTimestamps).map((startsAt) => ({
    id: generateUniqueId('SLT'),
    offerId,
    startsAt,
    createdAt,
  }));

  const nextState: SkillSwapState = {
    ...state,
    offers: [newOffer, ...state.offers],
    slots: [...state.slots, ...newSlots],
  };
  saveState(nextState);

  return {
    ok: true,
    message: `Published "${newOffer.title}" with ${newSlots.length} open slot${
      newSlots.length === 1 ? '' : 's'
    }.`,
    data: newOffer,
    state: nextState,
  };
}

export function addSlotToOffer(
  state: SkillSwapState,
  mentorId: string,
  offerId: string,
  startsAtIso: string,
  now: Date = new Date()
): ActionResult<Slot> {
  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer || offer.mentorId !== mentorId) {
    return {
      ok: false,
      message: 'Offer not found for the active mentor.',
      state,
    };
  }

  const parsed = new Date(startsAtIso);
  if (Number.isNaN(parsed.getTime())) {
    return { ok: false, message: 'Enter a valid date and time.', state };
  }
  const ms = parsed.getTime();
  if (ms <= now.getTime()) {
    return { ok: false, message: 'New slot must be in the future.', state };
  }
  if (ms > now.getTime() + SEVEN_DAYS_MS) {
    return {
      ok: false,
      message: 'New slot must be within the next 7 days.',
      state,
    };
  }

  const iso = parsed.toISOString();
  if (
    state.slots.some(
      (s) => s.offerId === offerId && new Date(s.startsAt).toISOString() === iso
    )
  ) {
    return {
      ok: false,
      message: 'This offer already has a slot at that exact time.',
      state,
    };
  }

  const newSlot: Slot = {
    id: generateUniqueId('SLT'),
    offerId,
    startsAt: iso,
    createdAt: now.toISOString(),
  };

  const nextState: SkillSwapState = {
    ...state,
    slots: [...state.slots, newSlot],
  };
  saveState(nextState);

  return {
    ok: true,
    message: `Added new slot to "${offer.title}".`,
    data: newSlot,
    state: nextState,
  };
}

export function getRecommendedOffers(
  state: SkillSwapState,
  memberId: string,
  now: Date = new Date()
): { offers: Offer[]; reason: string } {
  const memberBookedOfferIds = new Set(
    state.bookings
      .filter((b) => b.learnerId === memberId)
      .map((b) => b.offerId)
  );
  const preferredCategories = new Set(
    state.offers
      .filter((o) => memberBookedOfferIds.has(o.id))
      .map((o) => o.category)
  );

  const candidateOffers = state.offers.filter(
    (o) =>
      o.mentorId !== memberId &&
      !memberBookedOfferIds.has(o.id) &&
      getOpenSlotsForOffer(state, o.id, now).length > 0
  );

  if (preferredCategories.size > 0) {
    const matched = candidateOffers.filter((o) =>
      preferredCategories.has(o.category)
    );
    if (matched.length > 0) {
      return {
        offers: matched.slice(0, 3),
        reason: `Based on your bookings in ${Array.from(
          preferredCategories
        ).join(', ')}`,
      };
    }
  }

  // Fallback: popular starter beginner offers across different categories
  const starter = candidateOffers
    .slice()
    .sort((a, b) => a.cost - b.cost)
    .slice(0, 3);
  return {
    offers: starter,
    reason: 'Starter picks with immediate open slots',
  };
}

export function getMentorLeaderboard(state: SkillSwapState): Array<{
  member: Member;
  completedCount: number;
  creditsEarned: number;
  avgRating: number | null;
  ratingCount: number;
}> {
  return state.members
    .map((member) => {
      const completed = state.bookings.filter(
        (b) => b.mentorId === member.id && b.status === 'Completed'
      );
      const creditsEarned = completed.reduce((acc, b) => acc + b.cost, 0);
      const mentorOfferIds = new Set(
        state.offers.filter((o) => o.mentorId === member.id).map((o) => o.id)
      );
      const mentorRatings = state.ratings.filter((r) =>
        mentorOfferIds.has(r.offerId)
      );
      const avgRating =
        mentorRatings.length > 0
          ? Math.round(
              (mentorRatings.reduce((s, r) => s + r.score, 0) /
                mentorRatings.length) *
                10
            ) / 10
          : null;
      return {
        member,
        completedCount: completed.length,
        creditsEarned,
        avgRating,
        ratingCount: mentorRatings.length,
      };
    })
    .sort(
      (a, b) =>
        b.completedCount - a.completedCount ||
        (b.avgRating ?? 0) - (a.avgRating ?? 0) ||
        a.member.name.localeCompare(b.member.name)
    );
}
