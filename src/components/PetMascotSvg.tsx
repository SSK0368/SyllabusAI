import React from 'react';
import { motion } from 'motion/react';
import type { PetColorVariant } from '../types/syllabus';

interface PetMascotSvgProps {
  variant?: PetColorVariant;
  size?: number;
  animated?: boolean;
  className?: string;
}

const PALETTES: Record<
  PetColorVariant,
  { body: string; belly: string; ear: string; hat: string; rim: string; cheek: string }
> = {
  indigo: {
    body: '#4F46E5',
    belly: '#C7D2FE',
    ear: '#3730A3',
    hat: '#0F172A',
    rim: '#F59E0B',
    cheek: '#FB7185',
  },
  teal: {
    body: '#0D9488',
    belly: '#CCFBF1',
    ear: '#115E59',
    hat: '#1E293B',
    rim: '#38BDF8',
    cheek: '#FDA4AF',
  },
  violet: {
    body: '#7C3AED',
    belly: '#EDE9FE',
    ear: '#5B21B6',
    hat: '#1E1B4B',
    rim: '#34D399',
    cheek: '#F472B6',
  },
  amber: {
    body: '#D97706',
    belly: '#FEF3C7',
    ear: '#92400E',
    hat: '#1E293B',
    rim: '#818CF8',
    cheek: '#FB7185',
  },
};

export const PetMascotSvg: React.FC<PetMascotSvgProps> = ({
  variant = 'indigo',
  size = 56,
  animated = false,
  className = '',
}) => {
  const c = PALETTES[variant] ?? PALETTES.indigo;

  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      animate={animated ? { y: [0, -3.5, 0] } : undefined}
      transition={
        animated
          ? { duration: 2.6, repeat: Infinity, ease: 'easeInOut' }
          : undefined
      }
      aria-hidden="true"
    >
      {/* Cute little ears / antennae */}
      <path d="M27 36 C20 22, 31 18, 36 30" fill={c.ear} />
      <path d="M73 36 C80 22, 69 18, 64 30" fill={c.ear} />

      {/* Playful Mini Study Cap / Headgear */}
      <path d="M50 11 L73 20 L50 28 L27 20 Z" fill={c.hat} />
      <rect x="38" y="23" width="24" height="6" rx="2.5" fill={c.hat} />
      <circle cx="50" cy="14" r="2.6" fill={c.rim} />
      <path d="M70 21 L73 32" stroke={c.rim} strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="73" cy="33" r="2.5" fill={c.rim} />

      {/* Waving left arm */}
      <motion.path
        d="M21 60 C11 54, 10 43, 17 40 C22 38, 25 47, 25 54"
        fill={c.ear}
        animate={animated ? { rotate: [0, -12, 6, -10, 0] } : undefined}
        style={{ originX: '24px', originY: '56px' }}
        transition={
          animated
            ? { duration: 2.8, repeat: Infinity, repeatDelay: 1.4, ease: 'easeInOut' }
            : undefined
        }
      />
      {/* Right arm */}
      <path d="M79 60 C87 64, 86 73, 79 74 C75 74, 74 68, 76 62" fill={c.ear} />

      {/* Chubby monster body */}
      <rect x="21" y="27" width="58" height="58" rx="26" fill={c.body} />
      {/* Soft belly */}
      <ellipse cx="50" cy="69" rx="18" ry="12" fill={c.belly} />

      {/* Cute cheeks */}
      <ellipse cx="31" cy="56" rx="4" ry="2.6" fill={c.cheek} opacity="0.65" />
      <ellipse cx="69" cy="56" rx="4" ry="2.6" fill={c.cheek} opacity="0.65" />

      {/* Expressive eyes */}
      <circle cx="38" cy="48" r="6.5" fill="#FFFFFF" />
      <circle cx="62" cy="48" r="6.5" fill="#FFFFFF" />
      <circle cx="39.5" cy="48" r="3.4" fill="#0F172A" />
      <circle cx="63.5" cy="48" r="3.4" fill="#0F172A" />
      <circle cx="40.8" cy="46.5" r="1.2" fill="#FFFFFF" />
      <circle cx="64.8" cy="46.5" r="1.2" fill="#FFFFFF" />

      {/* Fun round study glasses */}
      <circle cx="38" cy="48" r="9.5" stroke="#0F172A" strokeWidth="2.6" fill="rgba(255,255,255,0.12)" />
      <circle cx="62" cy="48" r="9.5" stroke="#0F172A" strokeWidth="2.6" fill="rgba(255,255,255,0.12)" />
      <path d="M47.5 47.5 Q50 45.5 52.5 47.5" stroke="#0F172A" strokeWidth="2.4" strokeLinecap="round" />

      {/* Happy smile */}
      <path
        d="M44 59 Q50 64.5 56 59"
        stroke="#0F172A"
        strokeWidth="2.6"
        strokeLinecap="round"
        fill="none"
      />

      {/* Little feet */}
      <ellipse cx="38" cy="86" rx="7" ry="4" fill={c.ear} />
      <ellipse cx="62" cy="86" rx="7" ry="4" fill={c.ear} />
    </motion.svg>
  );
};
