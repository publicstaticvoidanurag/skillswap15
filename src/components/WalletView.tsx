import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Coins,
  Download,
  Layers,
  RefreshCw,
  Tag,
  TrendingUp,
} from 'lucide-react';
import { LedgerTransactionType, SkillSwapState } from '../types/skillswap';
import {
  getMemberBalance,
  MAX_ACTIVE_BOOKINGS,
} from '../engine/skillSwapEngine';
import { downloadCsv, formatDateTime } from '../utils/formatters';

interface WalletViewProps {
  state: SkillSwapState;
  onBrowseMarketplace: () => void;
  onOpenSessions: () => void;
}

const RAIL_FILTERS: Array<{
  type: 'All' | LedgerTransactionType;
  label: string;
  icon: typeof Layers;
}> = [
  { type: 'All', label: 'All Ledger Entries', icon: Layers },
  { type: 'Starting credits', label: 'Starting Grant', icon: Coins },
  { type: 'Earning', label: 'Mentoring Earnings', icon: ArrowDownLeft },
  { type: 'Refund', label: 'Refunds', icon: RefreshCw },
  { type: 'Booking', label: 'Bookings', icon: ArrowUpRight },
];

// Deterministic cosmic particle positions for the static Orbix backdrop sphere
const COSMIC_SPECKLES = [
  { cx: 50, cy: 14, r: 1.1, o: 0.75 },
  { cx: 42, cy: 19, r: 0.8, o: 0.55 },
  { cx: 58, cy: 18, r: 1.2, o: 0.8 },
  { cx: 35, cy: 25, r: 1.0, o: 0.65 },
  { cx: 65, cy: 26, r: 0.9, o: 0.6 },
  { cx: 48, cy: 28, r: 1.3, o: 0.85 },
  { cx: 29, cy: 34, r: 0.8, o: 0.5 },
  { cx: 71, cy: 33, r: 1.1, o: 0.7 },
  { cx: 54, cy: 36, r: 0.9, o: 0.65 },
  { cx: 38, cy: 40, r: 1.2, o: 0.7 },
  { cx: 62, cy: 42, r: 1.0, o: 0.6 },
  { cx: 24, cy: 44, r: 0.9, o: 0.45 },
  { cx: 76, cy: 45, r: 0.8, o: 0.5 },
  { cx: 46, cy: 47, r: 0.7, o: 0.4 },
  { cx: 32, cy: 52, r: 1.0, o: 0.5 },
  { cx: 68, cy: 51, r: 1.1, o: 0.55 },
];

export function WalletView({
  state,
  onBrowseMarketplace,
  onOpenSessions,
}: WalletViewProps) {
  const [typeFilter, setTypeFilter] = useState<'All' | LedgerTransactionType>('All');
  const [selectedEntryIdx, setSelectedEntryIdx] = useState<number | null>(null);

  useEffect(() => {
    setSelectedEntryIdx(null);
  }, [state.activeMemberId]);

  const activeMember = state.members.find((m) => m.id === state.activeMemberId);

  const memberLedger = useMemo(() => {
    return state.ledger
      .filter((e) => e.memberId === state.activeMemberId)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }, [state.ledger, state.activeMemberId]);

  const chronologicalLedger = useMemo(() => {
    return [...memberLedger].reverse();
  }, [memberLedger]);

  const filteredLedger = useMemo(() => {
    if (typeFilter === 'All') return memberLedger;
    return memberLedger.filter((e) => e.transactionType === typeFilter);
  }, [memberLedger, typeFilter]);

  const totals = useMemo(() => {
    let starting = 0;
    let bookings = 0;
    let refunds = 0;
    let earnings = 0;
    for (const entry of memberLedger) {
      if (entry.transactionType === 'Starting credits') starting += entry.amount;
      else if (entry.transactionType === 'Booking') bookings += entry.amount;
      else if (entry.transactionType === 'Refund') refunds += entry.amount;
      else if (entry.transactionType === 'Earning') earnings += entry.amount;
    }
    const ledgerSum = starting + bookings + refunds + earnings;
    return { starting, bookings, refunds, earnings, ledgerSum };
  }, [memberLedger]);

  const liveBalance = getMemberBalance(state, state.activeMemberId);
  const storedBalance = state.wallets[state.activeMemberId] ?? 0;
  const isReconciled =
    liveBalance === totals.ledgerSum && storedBalance === liveBalance;

  const activeBookingsCount = state.bookings.filter(
    (b) => b.learnerId === state.activeMemberId && b.status === 'Booked'
  ).length;

  const balanceSeries = useMemo(() => {
    let running = 0;
    return chronologicalLedger.map((entry) => {
      running += entry.amount;
      return {
        entry,
        runningBalance: running,
      };
    });
  }, [chronologicalLedger]);

  const maxChartBal = Math.max(
    1000,
    ...balanceSeries.map((pt) => pt.runningBalance)
  );
  const minChartBal = Math.min(
    0,
    ...balanceSeries.map((pt) => pt.runningBalance)
  );
  const balSpan = Math.max(1, maxChartBal - minChartBal);

  // Build static SVG polyline coordinates in a 420x130 chart box
  const chartPoints = useMemo(() => {
    if (balanceSeries.length === 0) return [];
    const width = 400;
    const height = 104;
    const padX = 18;
    const padY = 16;
    return balanceSeries.map((pt, idx) => {
      const x =
        balanceSeries.length === 1
          ? padX + width / 2
          : padX + (idx / (balanceSeries.length - 1)) * (width - padX * 2);
      const norm = (pt.runningBalance - minChartBal) / balSpan;
      const y = padY + (1 - norm) * (height - padY);
      return {
        ...pt,
        idx,
        x: Math.round(x * 10) / 10,
        y: Math.round(y * 10) / 10,
      };
    });
  }, [balanceSeries, minChartBal, balSpan]);

  const activeNode =
    selectedEntryIdx !== null && chartPoints[selectedEntryIdx]
      ? chartPoints[selectedEntryIdx]
      : chartPoints[chartPoints.length - 1] ?? null;

  const deltaFromStart = liveBalance - totals.starting;
  const deltaPct =
    totals.starting > 0
      ? Math.round((deltaFromStart / totals.starting) * 100)
      : 0;

  const projectedNet = liveBalance + totals.earnings - Math.abs(totals.bookings);

  // Orbit peer advisor tags around the static cosmic glow sphere
  const peerTags = useMemo(() => {
    const roles = ['Mentoring', 'Bookings', 'Credits', 'Schedule'];
    const tagColors = [
      'bg-amber-500 text-slate-950',
      'bg-sky-500 text-slate-950',
      'bg-rose-500 text-white',
      'bg-emerald-500 text-slate-950',
    ];
    return state.members.slice(0, 4).map((m, idx) => ({
      member: m,
      role: roles[idx % roles.length],
      badgeClass: tagColors[idx % tagColors.length],
    }));
  }, [state.members]);

  const handleExportCsv = () => {
    const rows: string[][] = [
      [
        'Date',
        'Transaction ID',
        'Type',
        'Booking ID',
        'Description',
        'Amount (Credits)',
      ],
      ...memberLedger.map((entry) => [
        new Date(entry.createdAt).toISOString(),
        entry.id,
        entry.transactionType,
        entry.bookingId ?? '',
        entry.description,
        String(entry.amount),
      ]),
    ];
    downloadCsv(`skillswap-ledger-${state.activeMemberId}.csv`, rows);
  };

  const quotaPercent = Math.min(
    100,
    Math.round((activeBookingsCount / MAX_ACTIVE_BOOKINGS) * 100)
  );
  const earnSharePct = Math.min(
    100,
    Math.round((totals.earnings / Math.max(1, totals.starting + totals.earnings)) * 100)
  );
  const spendSharePct = Math.min(
    100,
    Math.round(
      (Math.abs(totals.bookings) / Math.max(1, totals.starting + totals.earnings)) *
        100
    )
  );
  const refundSharePct = Math.min(
    100,
    Math.round(
      (totals.refunds / Math.max(1, Math.abs(totals.bookings) || 1000)) * 100
    )
  );

  return (
    /* Orbix Assessor-inspired Cosmic Obsidian Finance UI (100% static, zero 3D/rotatable canvas) */
    <div className="relative overflow-hidden rounded-3xl border border-fuchsia-950/50 bg-[#06030A] text-white shadow-2xl">
      {/* Static Ambient Cosmic Sphere Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute left-1/2 top-[-140px] h-[540px] w-[540px] -translate-x-1/2 rounded-full opacity-80"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(217, 70, 239, 0.38) 0%, rgba(157, 23, 77, 0.28) 38%, rgba(46, 16, 101, 0.14) 64%, rgba(6, 3, 10, 0) 76%)',
          }}
        />
        <svg
          viewBox="0 0 100 60"
          className="absolute left-1/2 top-0 h-80 w-[620px] -translate-x-1/2"
          fill="none"
        >
          <circle
            cx="50"
            cy="35"
            r="26"
            stroke="rgba(232, 121, 249, 0.14)"
            strokeWidth="0.35"
            strokeDasharray="1.2 1.8"
          />
          {COSMIC_SPECKLES.map((s, i) => (
            <circle
              key={i}
              cx={s.cx}
              cy={s.cy}
              r={s.r * 0.35}
              fill="#F5D0FE"
              opacity={s.o}
            />
          ))}
        </svg>
      </div>

      <div className="relative z-10 flex flex-col lg:flex-row">
        {/* Slim Vertical Cosmic Rail */}
        <aside className="flex flex-row items-center justify-between gap-2 overflow-x-auto border-b border-white/10 bg-[#0A0611]/90 p-3 lg:w-16 lg:flex-col lg:border-b-0 lg:border-r lg:py-5 shrink-0">
          <div className="flex flex-row gap-2 lg:flex-col">
            {RAIL_FILTERS.map((item) => {
              const Icon = item.icon;
              const active = typeFilter === item.type;
              return (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => setTypeFilter(item.type)}
                  title={item.label}
                  aria-label={item.label}
                  className={`flex h-10 w-10 items-center justify-center rounded-xl shrink-0 ${
                    active
                      ? 'bg-gradient-to-br from-rose-500 to-fuchsia-600 text-white'
                      : 'text-zinc-400 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onOpenSessions}
            title="Open My Sessions"
            aria-label="Open My Sessions"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-zinc-200 hover:bg-white/15 shrink-0"
          >
            <CalendarClock className="h-4 w-4" />
          </button>
        </aside>

        {/* Main Cosmic Stage */}
        <div className="min-w-0 flex-1 space-y-6 p-5 sm:p-7">
          {/* Upper Cosmic Header Row: Peer Nodes + Top-Right Stage Numbers (01 / 02 / 03) */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Static Peer Advisor Chips over the Cosmic Dome */}
            <div className="flex flex-col justify-between space-y-4 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-fuchsia-200/80">
                    Credit Wallet · {activeMember?.name} (
                    <span className="font-mono text-white">
                      {activeMember?.enrollmentId}
                    </span>
                    )
                  </p>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    Static reconciled balance &amp; period breakdown
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap shrink-0"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export CSV
                  </button>
                  <button
                    type="button"
                    onClick={onBrowseMarketplace}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-zinc-200 whitespace-nowrap shrink-0"
                  >
                    Marketplace →
                  </button>
                </div>
              </div>

              {/* Static Floating Member Chips (mirrors Orbix Sofi / Theo / Martin / Luna labels) */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {peerTags.map(({ member, role, badgeClass }) => {
                  const isActive = member.id === state.activeMemberId;
                  return (
                    <div
                      key={member.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 backdrop-blur-sm ${
                        isActive
                          ? 'border-fuchsia-400/50 bg-white/15'
                          : 'border-white/10 bg-white/[0.06]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-white">
                          {member.name.split(' ')[0]}
                        </p>
                        <p className="font-mono text-[10px] text-zinc-400">
                          {member.enrollmentId}
                        </p>
                      </div>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${badgeClass}`}
                      >
                        {role}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Top-Right Step Readouts (01 / 02 / 03 like Orbix Balance / Cashflow / Projected) */}
            <div className="flex flex-col justify-center space-y-2.5 rounded-2xl border border-white/10 bg-black/35 p-4 lg:col-span-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-white tabular-nums">
                  {liveBalance.toLocaleString()} credits
                </span>
                <span className="font-mono text-xs text-zinc-400">
                  Balance · 01
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-white/10 pt-2">
                <span className="font-mono text-xs font-semibold text-emerald-400 tabular-nums">
                  +{(totals.earnings + totals.refunds).toLocaleString()} credits
                </span>
                <span className="font-mono text-xs text-zinc-400">
                  Inflow · 02
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-white/10 pt-2">
                <span className="font-mono text-xs font-semibold text-fuchsia-300 tabular-nums">
                  {Math.max(0, projectedNet).toLocaleString()} credits
                </span>
                <span className="font-mono text-xs text-zinc-400">
                  Net Scope · 03
                </span>
              </div>
            </div>
          </div>

          {/* Center Orbix Row: Balance Hero + Static Curve Chart + Magenta Insight Card */}
          <section className="grid grid-cols-1 items-stretch gap-5 xl:grid-cols-12">
            {/* Left Balance & 2x2 Sub-Metrics (4 cols) */}
            <div className="flex flex-col justify-between space-y-5 rounded-2xl border border-white/10 bg-[#0D0714]/85 p-5 xl:col-span-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-zinc-400">
                    Balance of the Period
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${
                      deltaPct >= 0
                        ? 'bg-rose-500 text-white'
                        : 'bg-zinc-800 text-zinc-200'
                    }`}
                  >
                    {deltaPct >= 0 ? `+${deltaPct}%` : `${deltaPct}%`} vs start
                  </span>
                </div>

                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-mono text-4xl font-bold tracking-tight text-white tabular-nums">
                    {liveBalance.toLocaleString()}
                  </span>
                  <span className="text-sm font-medium text-zinc-400">
                    credits
                  </span>
                </div>

                <p className="mt-1.5 text-xs text-zinc-400">
                  Ledger status:{' '}
                  <strong className="text-white">
                    {isReconciled ? '100% Reconciled' : 'Check Ledger'}
                  </strong>
                </p>
              </div>

              {/* 2x2 Sub-Metrics (Received / Earned / Refunds / Spent) */}
              <div className="grid grid-cols-2 gap-4 border-t border-white/10 pt-4">
                <div>
                  <p className="text-[11px] text-zinc-400">Starting Grant</p>
                  <p className="mt-0.5 font-mono text-base font-bold text-white tabular-nums">
                    {totals.starting.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-400">Earned Mentoring</p>
                  <p className="mt-0.5 font-mono text-base font-bold text-emerald-400 tabular-nums">
                    +{totals.earnings.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-400">Refunds</p>
                  <p className="mt-0.5 font-mono text-base font-bold text-sky-400 tabular-nums">
                    +{totals.refunds.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-400">Spent on Bookings</p>
                  <p className="mt-0.5 font-mono text-base font-bold text-rose-400 tabular-nums">
                    {totals.bookings.toLocaleString()}
                  </p>
                </div>
              </div>
            </div>

            {/* Middle Static Running Balance Curve & Callout Box (4 cols) */}
            <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0D0714]/85 p-5 xl:col-span-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-semibold text-white">
                    Credit Trajectory
                  </h2>
                  <p className="text-[11px] text-zinc-400">
                    Click any dot to inspect ledger checkpoint
                  </p>
                </div>
                {activeNode && (
                  <div className="rounded-xl border border-white/15 bg-[#191024] px-3 py-2 text-right">
                    <p className="font-mono text-[10px] text-zinc-400">
                      {activeNode.entry.transactionType}
                    </p>
                    <p className="font-mono text-sm font-bold text-white tabular-nums">
                      {activeNode.entry.amount >= 0
                        ? `+${activeNode.entry.amount.toLocaleString()}`
                        : activeNode.entry.amount.toLocaleString()}{' '}
                      credits
                    </p>
                    <p className="font-mono text-[10px] text-fuchsia-300 tabular-nums">
                      Bal: {activeNode.runningBalance.toLocaleString()}
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-3">
                {chartPoints.length === 0 ? (
                  <p className="py-10 text-center text-xs text-zinc-500">
                    No transactions recorded yet.
                  </p>
                ) : (
                  <svg
                    viewBox="0 0 400 130"
                    className="h-36 w-full overflow-visible"
                    role="img"
                    aria-label="Static running credit balance curve"
                  >
                    {/* Subtle Grid Lines */}
                    <line
                      x1="12"
                      y1="24"
                      x2="388"
                      y2="24"
                      stroke="rgba(255,255,255,0.08)"
                      strokeDasharray="3 3"
                    />
                    <line
                      x1="12"
                      y1="66"
                      x2="388"
                      y2="66"
                      stroke="rgba(255,255,255,0.08)"
                      strokeDasharray="3 3"
                    />
                    <line
                      x1="12"
                      y1="108"
                      x2="388"
                      y2="108"
                      stroke="rgba(255,255,255,0.12)"
                    />

                    {/* Static Connecting Line */}
                    {chartPoints.length > 1 && (
                      <polyline
                        fill="none"
                        stroke="#E879F9"
                        strokeWidth="2.2"
                        points={chartPoints
                          .map((p) => `${p.x},${p.y}`)
                          .join(' ')}
                      />
                    )}

                    {/* Clickable Static Checkpoint Dots */}
                    {chartPoints.map((pt) => {
                      const isSelected = activeNode?.idx === pt.idx;
                      return (
                        <g key={pt.entry.id}>
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isSelected ? 5.5 : 3.8}
                            fill={
                              isSelected
                                ? '#FFFFFF'
                                : pt.entry.amount >= 0
                                ? '#F472B6'
                                : '#FB7185'
                            }
                            stroke="#12081C"
                            strokeWidth="1.5"
                            className="cursor-pointer"
                            onClick={() => setSelectedEntryIdx(pt.idx)}
                          />
                        </g>
                      );
                    })}
                  </svg>
                )}

                <div className="flex justify-between px-2 font-mono text-[10px] text-zinc-500">
                  <span>Start ({totals.starting.toLocaleString()})</span>
                  <span>{balanceSeries.length} entries</span>
                  <span>Current ({liveBalance.toLocaleString()})</span>
                </div>
              </div>
            </div>

            {/* Right Magenta Frosted Advisor Card (mirrors Orbix Martin card, 4 cols) */}
            <div className="flex flex-col justify-between rounded-2xl border border-rose-400/25 bg-gradient-to-br from-rose-900/55 via-[#281235] to-fuchsia-950/75 p-5 xl:col-span-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 font-display text-sm font-bold text-white">
                    {activeMember?.name
                      .split(' ')
                      .map((n) => n[0])
                      .join('')
                      .slice(0, 2)}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">
                      {activeMember?.name}
                    </p>
                    <p className="text-[11px] text-fuchsia-200/80">
                      Student Credit Audit
                    </p>
                  </div>
                </div>
                <TrendingUp className="h-4 w-4 text-rose-300 shrink-0" />
              </div>

              <div className="my-4 rounded-xl border border-white/15 bg-black/25 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {isReconciled ? 'Balance Reconciled' : 'Ledger Mismatch'}
                </p>
                <p className="mt-1.5 font-mono text-xs text-zinc-200 tabular-nums">
                  {totals.starting.toLocaleString()} +{' '}
                  {totals.earnings.toLocaleString()} +{' '}
                  {totals.refunds.toLocaleString()} −{' '}
                  {Math.abs(totals.bookings).toLocaleString()} ={' '}
                  <strong className="text-white">
                    {liveBalance.toLocaleString()} credits
                  </strong>
                </p>
              </div>

              <button
                type="button"
                onClick={onBrowseMarketplace}
                className="w-full rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-zinc-200"
              >
                Explore Skill Offers →
              </button>
            </div>
          </section>

          {/* Bottom 4 Category Progress Cards (mirrors Orbix Academy / Installment / iFood / Market strip) */}
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-white/10 bg-[#0D0814] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">Active Bookings</span>
                <Tag className="h-3.5 w-3.5 text-rose-400" />
              </div>
              <p className="mt-1 text-[11px] text-zinc-400">
                Quota · {activeBookingsCount} of {MAX_ACTIVE_BOOKINGS} slots
              </p>
              <div className="mt-3 flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                  <div
                    style={{ width: `${quotaPercent}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-rose-500 to-fuchsia-400"
                  />
                </div>
                <span className="font-mono text-xs font-bold text-white tabular-nums">
                  {activeBookingsCount}/{MAX_ACTIVE_BOOKINGS}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0D0814] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">Mentoring Income</span>
                <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-400" />
              </div>
              <p className="mt-1 text-[11px] text-zinc-400">
                Released after session start
              </p>
              <div className="mt-3 flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                  <div
                    style={{ width: `${earnSharePct}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-400"
                  />
                </div>
                <span className="font-mono text-xs font-bold text-emerald-400 tabular-nums">
                  +{totals.earnings.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0D0814] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">Booking Spend</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-amber-400" />
              </div>
              <p className="mt-1 text-[11px] text-zinc-400">
                Escrowed on confirmed sessions
              </p>
              <div className="mt-3 flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                  <div
                    style={{ width: `${spendSharePct}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-rose-500"
                  />
                </div>
                <span className="font-mono text-xs font-bold text-rose-400 tabular-nums">
                  {totals.bookings.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0D0814] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">2h Refund Shield</span>
                <RefreshCw className="h-3.5 w-3.5 text-sky-400" />
              </div>
              <p className="mt-1 text-[11px] text-zinc-400">
                100% returned if cancelled ≥2h prior
              </p>
              <div className="mt-3 flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                  <div
                    style={{ width: `${refundSharePct}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-400"
                  />
                </div>
                <span className="font-mono text-xs font-bold text-sky-400 tabular-nums">
                  +{totals.refunds.toLocaleString()}
                </span>
              </div>
            </div>
          </section>

          {/* Bottom Transaction Register Table */}
          <section className="rounded-2xl border border-white/10 bg-[#0D0814]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
              <div>
                <h2 className="font-display text-base font-bold text-white">
                  Credit Transaction Register
                </h2>
                <p className="text-xs text-zinc-400">
                  Every booking, cancellation refund, and mentoring earning recorded chronologically
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1 rounded-lg border border-white/10 bg-[#07040B] p-1">
                {(
                  [
                    'All',
                    'Starting credits',
                    'Booking',
                    'Refund',
                    'Earning',
                  ] as const
                ).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setTypeFilter(type)}
                    className={`rounded-md px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
                      typeFilter === type
                        ? 'bg-gradient-to-r from-rose-500 to-fuchsia-600 text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            {filteredLedger.length === 0 ? (
              <div className="p-10 text-center text-sm text-zinc-400">
                No transactions match &ldquo;{typeFilter}&rdquo;.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/10 text-xs font-medium text-zinc-400">
                      <th className="py-3 pl-5 pr-3">Date &amp; Time</th>
                      <th className="py-3 px-3">Type</th>
                      <th className="py-3 px-3">Session / Description</th>
                      <th className="py-3 px-3">Booking ID</th>
                      <th className="py-3 pl-3 pr-5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredLedger.map((entry) => {
                      const isPositive = entry.amount >= 0;
                      return (
                        <tr key={entry.id} className="hover:bg-white/[0.03]">
                          <td className="py-3 pl-5 pr-3 text-xs text-zinc-400 whitespace-nowrap">
                            {formatDateTime(entry.createdAt)}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                                entry.transactionType === 'Earning'
                                  ? 'text-emerald-400'
                                  : entry.transactionType === 'Refund'
                                  ? 'text-sky-400'
                                  : entry.transactionType === 'Booking'
                                  ? 'text-rose-400'
                                  : 'text-zinc-200'
                              }`}
                            >
                              {entry.transactionType === 'Booking' && (
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              )}
                              {entry.transactionType === 'Earning' && (
                                <ArrowDownLeft className="h-3.5 w-3.5" />
                              )}
                              {entry.transactionType === 'Refund' && (
                                <RefreshCw className="h-3.5 w-3.5" />
                              )}
                              {entry.transactionType}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-xs font-medium text-zinc-100">
                            {entry.description}
                          </td>
                          <td className="py-3 px-3 font-mono text-xs text-zinc-400 whitespace-nowrap">
                            {entry.bookingId ?? '—'}
                          </td>
                          <td
                            className={`py-3 pl-3 pr-5 text-right font-mono text-xs font-bold tabular-nums whitespace-nowrap ${
                              isPositive ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {isPositive
                              ? `+${entry.amount.toLocaleString()}`
                              : entry.amount.toLocaleString()}{' '}
                            credits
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
