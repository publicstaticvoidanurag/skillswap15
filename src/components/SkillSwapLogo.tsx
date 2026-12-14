import { useId } from 'react';
import { motion } from 'motion/react';

interface SkillSwapLogoProps {
  size?: 'sm' | 'md';
  showText?: boolean;
  invertedText?: boolean;
  animated?: boolean;
  loop?: boolean;
}

export function SkillSwapLogo({
  size = 'md',
  showText = true,
  invertedText = false,
  animated = false,
  loop = false,
}: SkillSwapLogoProps) {
  const gradId = useId();
  const iconSize = size === 'sm' ? 'h-7 w-7' : 'h-8 w-8';
  const textSize = size === 'sm' ? 'text-base' : 'text-xl';

  if (!animated) {
    return (
      <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
        <svg
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
          className={`${iconSize} shrink-0`}
        >
          <defs>
            <linearGradient
              id={gradId}
              x1="2"
              y1="2"
              x2="34"
              y2="34"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#F43F5E" />
              <stop offset="55%" stopColor="#EC4899" />
              <stop offset="100%" stopColor="#6366F1" />
            </linearGradient>
          </defs>
          <rect
            x="1"
            y="1"
            width="34"
            height="34"
            rx="10"
            fill={`url(#${gradId})`}
          />
          <path
            d="M11 14.5C11 11.462 13.462 9 16.5 9H22.5L19.5 6"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M25 21.5C25 24.538 22.538 27 19.5 27H13.5L16.5 30"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="13" cy="20.5" r="2" fill="#FFFFFF" />
          <circle cx="23" cy="15.5" r="2" fill="#FFFFFF" />
        </svg>

        {showText && (
          <span
            className={`font-display ${textSize} font-bold tracking-tight ${
              invertedText
                ? 'text-white'
                : 'text-slate-900 dark:text-slate-50'
            }`}
          >
            SkillSwap
          </span>
        )}
      </span>
    );
  }

  const loopDuration = 3.2;

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <motion.svg
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        className={`${iconSize} shrink-0`}
        initial={{ opacity: 0, scale: 0.82, rotate: -10 }}
        animate={
          loop
            ? {
                opacity: [0, 1, 1, 0],
                scale: [0.8, 1, 1, 0.8],
                rotate: [-10, 0, 0, 10],
              }
            : { opacity: 1, scale: 1, rotate: 0 }
        }
        transition={
          loop
            ? {
                duration: loopDuration,
                times: [0, 0.22, 0.72, 1],
                repeat: Infinity,
                ease: 'easeInOut',
              }
            : { duration: 0.45, ease: [0.16, 1, 0.3, 1] }
        }
      >
        <defs>
          <linearGradient
            id={gradId}
            x1="2"
            y1="2"
            x2="34"
            y2="34"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#F43F5E" />
            <stop offset="55%" stopColor="#EC4899" />
            <stop offset="100%" stopColor="#6366F1" />
          </linearGradient>
        </defs>
        <rect
          x="1"
          y="1"
          width="34"
          height="34"
          rx="10"
          fill={`url(#${gradId})`}
        />
        <motion.path
          d="M11 14.5C11 11.462 13.462 9 16.5 9H22.5L19.5 6"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={
            loop
              ? { pathLength: [0, 1, 1, 0], opacity: [0, 1, 1, 0] }
              : { pathLength: 1, opacity: 1 }
          }
          transition={
            loop
              ? {
                  duration: loopDuration,
                  times: [0.06, 0.3, 0.7, 0.94],
                  repeat: Infinity,
                  ease: 'easeInOut',
                }
              : { duration: 0.55, delay: 0.12, ease: [0.16, 1, 0.3, 1] }
          }
        />
        <motion.path
          d="M25 21.5C25 24.538 22.538 27 19.5 27H13.5L16.5 30"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={
            loop
              ? { pathLength: [0, 1, 1, 0], opacity: [0, 1, 1, 0] }
              : { pathLength: 1, opacity: 1 }
          }
          transition={
            loop
              ? {
                  duration: loopDuration,
                  times: [0.1, 0.34, 0.68, 0.92],
                  repeat: Infinity,
                  ease: 'easeInOut',
                }
              : { duration: 0.55, delay: 0.18, ease: [0.16, 1, 0.3, 1] }
          }
        />
        <motion.circle
          cx="13"
          cy="20.5"
          r="2"
          fill="#FFFFFF"
          initial={{ scale: 0, opacity: 0 }}
          animate={
            loop
              ? { scale: [0, 1, 1, 0], opacity: [0, 1, 1, 0] }
              : { scale: 1, opacity: 1 }
          }
          transition={
            loop
              ? {
                  duration: loopDuration,
                  times: [0.14, 0.32, 0.7, 0.9],
                  repeat: Infinity,
                  ease: 'easeInOut',
                }
              : { duration: 0.3, delay: 0.3 }
          }
        />
        <motion.circle
          cx="23"
          cy="15.5"
          r="2"
          fill="#FFFFFF"
          initial={{ scale: 0, opacity: 0 }}
          animate={
            loop
              ? { scale: [0, 1, 1, 0], opacity: [0, 1, 1, 0] }
              : { scale: 1, opacity: 1 }
          }
          transition={
            loop
              ? {
                  duration: loopDuration,
                  times: [0.16, 0.35, 0.7, 0.9],
                  repeat: Infinity,
                  ease: 'easeInOut',
                }
              : { duration: 0.3, delay: 0.35 }
          }
        />
      </motion.svg>

      {showText && (
        <motion.span
          initial={{ opacity: 0, x: -6 }}
          animate={
            loop
              ? { opacity: [0, 1, 1, 0], x: [-6, 0, 0, 6] }
              : { opacity: 1, x: 0 }
          }
          transition={
            loop
              ? {
                  duration: loopDuration,
                  times: [0.06, 0.26, 0.72, 0.96],
                  repeat: Infinity,
                  ease: 'easeInOut',
                }
              : { duration: 0.38, delay: 0.1, ease: [0.16, 1, 0.3, 1] }
          }
          className={`font-display ${textSize} font-bold tracking-tight ${
            invertedText
              ? 'text-white'
              : 'text-slate-900 dark:text-slate-50'
          }`}
        >
          SkillSwap
        </motion.span>
      )}
    </span>
  );
}
