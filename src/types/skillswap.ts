export type SkillCategory =
  | 'Programming'
  | 'Design'
  | 'Languages'
  | 'Music'
  | 'Academics'
  | 'Creative'
  | 'Business';

export type SkillLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export type SessionDuration = 30 | 60;

export type BookingStatus = 'Booked' | 'Cancelled' | 'Completed';

export type LedgerTransactionType =
  | 'Starting credits'
  | 'Booking'
  | 'Refund'
  | 'Earning';

export interface Member {
  id: string;
  name: string;
  enrollmentId: string;
  roleTitle: string;
  major: string;
  createdAt: string;
}

export interface Wallet {
  memberId: string;
  balance: number;
}

export interface Offer {
  id: string;
  mentorId: string;
  title: string;
  category: SkillCategory;
  level: SkillLevel;
  duration: SessionDuration;
  cost: number; // 1 to 5 credits
  description: string;
  createdAt: string;
}

export interface Slot {
  id: string;
  offerId: string;
  startsAt: string; // ISO 8601
  createdAt: string;
}

export interface Booking {
  id: string; // Unique booking ID e.g. BK-48219A
  slotId: string;
  offerId: string;
  learnerId: string;
  mentorId: string;
  status: BookingStatus;
  cost: number;
  startsAt: string;
  duration: SessionDuration;
  refundAmount?: number;
  createdAt: string;
  cancelledAt?: string;
  completedAt?: string;
}

export interface LedgerEntry {
  id: string;
  memberId: string;
  bookingId?: string;
  transactionType: LedgerTransactionType;
  amount: number; // positive or negative integer
  description: string;
  createdAt: string;
}

export interface Rating {
  id: string;
  bookingId: string;
  learnerId: string;
  offerId: string;
  score: number; // 1 to 5
  createdAt: string;
}

export interface SkillSwapState {
  version: number;
  activeMemberId: string;
  members: Member[];
  wallets: Record<string, number>;
  offers: Offer[];
  slots: Slot[];
  bookings: Booking[];
  ledger: LedgerEntry[];
  ratings: Rating[];
}

export interface ActionResult<T = undefined> {
  ok: boolean;
  message: string;
  data?: T;
  state: SkillSwapState;
}

export interface CreateOfferInput {
  title: string;
  category: SkillCategory;
  level: SkillLevel;
  duration: SessionDuration;
  cost: number;
  description?: string;
  slotStartsAtList: string[];
}
