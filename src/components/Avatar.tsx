// Avatar (2026/11/30, style C3): a light role-colour circle with no ring, and a
// geometric shape in the role's strong colour. Only the shape is saved
// (users.avatar_shape); the colours come from the role.
import type { ReactNode } from 'react'
import type { AvatarShape } from '../../shared/avatar-shapes'

// For the menu where people change their avatar
export const AVATAR_SHAPE_NAMES: Record<AvatarShape, string> = {
  scallop: '波浪花',
  burst: '鋸齒星',
  heart: '愛心',
  clover: '幸運草',
  bolt: '閃電',
  bow: '蝴蝶結',
  leaf: '葉形',
  halves: '雙半圓',
  moon: '新月',
  petals: '六瓣花',
}

// The theme colours, so changing them in theme.css changes every avatar
const ROLE_COLORS = {
  owner: {
    background: 'var(--color-owner-avatar)',
    shape: 'var(--color-owner-strong)',
  },
  tester: {
    background: 'var(--color-tester-avatar)',
    shape: 'var(--color-tester-strong)',
  },
}

// Each shape is drawn in a 100×100 box and filled with currentColor
const SHAPES: Record<AvatarShape, ReactNode> = {
  // 波浪花
  scallop: (
    <polygon
      points="50.00,21.00 50.76,21.03 51.51,21.11 52.26,21.24 53.00,21.42 53.73,21.66 54.44,21.95 55.14,22.29 55.81,22.68 56.45,23.13 57.07,23.63 57.64,24.19 58.18,24.82 58.66,25.54 59.06,26.39 59.18,27.83 60.29,26.90 61.17,26.58 62.02,26.41 62.84,26.35 63.65,26.36 64.44,26.44 65.21,26.58 65.96,26.77 66.69,27.02 67.40,27.32 68.08,27.67 68.74,28.06 69.36,28.50 69.95,28.98 70.51,29.49 71.02,30.05 71.50,30.64 71.94,31.26 72.33,31.92 72.68,32.60 72.98,33.31 73.23,34.04 73.42,34.79 73.56,35.56 73.64,36.35 73.65,37.16 73.59,37.98 73.42,38.83 73.10,39.71 72.17,40.82 73.61,40.94 74.46,41.34 75.18,41.82 75.81,42.36 76.37,42.93 76.87,43.55 77.32,44.19 77.71,44.86 78.05,45.56 78.34,46.27 78.58,47.00 78.76,47.74 78.89,48.49 78.97,49.24 79.00,50.00 78.97,50.76 78.89,51.51 78.76,52.26 78.58,53.00 78.34,53.73 78.05,54.44 77.71,55.14 77.32,55.81 76.87,56.45 76.37,57.07 75.81,57.64 75.18,58.18 74.46,58.66 73.61,59.06 72.17,59.18 73.10,60.29 73.42,61.17 73.59,62.02 73.65,62.84 73.64,63.65 73.56,64.44 73.42,65.21 73.23,65.96 72.98,66.69 72.68,67.40 72.33,68.08 71.94,68.74 71.50,69.36 71.02,69.95 70.51,70.51 69.95,71.02 69.36,71.50 68.74,71.94 68.08,72.33 67.40,72.68 66.69,72.98 65.96,73.23 65.21,73.42 64.44,73.56 63.65,73.64 62.84,73.65 62.02,73.59 61.17,73.42 60.29,73.10 59.18,72.17 59.06,73.61 58.66,74.46 58.18,75.18 57.64,75.81 57.07,76.37 56.45,76.87 55.81,77.32 55.14,77.71 54.44,78.05 53.73,78.34 53.00,78.58 52.26,78.76 51.51,78.89 50.76,78.97 50.00,79.00 49.24,78.97 48.49,78.89 47.74,78.76 47.00,78.58 46.27,78.34 45.56,78.05 44.86,77.71 44.19,77.32 43.55,76.87 42.93,76.37 42.36,75.81 41.82,75.18 41.34,74.46 40.94,73.61 40.82,72.17 39.71,73.10 38.83,73.42 37.98,73.59 37.16,73.65 36.35,73.64 35.56,73.56 34.79,73.42 34.04,73.23 33.31,72.98 32.60,72.68 31.92,72.33 31.26,71.94 30.64,71.50 30.05,71.02 29.49,70.51 28.98,69.95 28.50,69.36 28.06,68.74 27.67,68.08 27.32,67.40 27.02,66.69 26.77,65.96 26.58,65.21 26.44,64.44 26.36,63.65 26.35,62.84 26.41,62.02 26.58,61.17 26.90,60.29 27.83,59.18 26.39,59.06 25.54,58.66 24.82,58.18 24.19,57.64 23.63,57.07 23.13,56.45 22.68,55.81 22.29,55.14 21.95,54.44 21.66,53.73 21.42,53.00 21.24,52.26 21.11,51.51 21.03,50.76 21.00,50.00 21.03,49.24 21.11,48.49 21.24,47.74 21.42,47.00 21.66,46.27 21.95,45.56 22.29,44.86 22.68,44.19 23.13,43.55 23.63,42.93 24.19,42.36 24.82,41.82 25.54,41.34 26.39,40.94 27.83,40.82 26.90,39.71 26.58,38.83 26.41,37.98 26.35,37.16 26.36,36.35 26.44,35.56 26.58,34.79 26.77,34.04 27.02,33.31 27.32,32.60 27.67,31.92 28.06,31.26 28.50,30.64 28.98,30.05 29.49,29.49 30.05,28.98 30.64,28.50 31.26,28.06 31.92,27.67 32.60,27.32 33.31,27.02 34.04,26.77 34.79,26.58 35.56,26.44 36.35,26.36 37.16,26.35 37.98,26.41 38.83,26.58 39.71,26.90 40.82,27.83 40.94,26.39 41.34,25.54 41.82,24.82 42.36,24.19 42.93,23.63 43.55,23.13 44.19,22.68 44.86,22.29 45.56,21.95 46.27,21.66 47.00,21.42 47.74,21.24 48.49,21.11 49.24,21.03"
      fill="currentColor"
    />
  ),
  // 鋸齒星
  burst: (
    <polygon
      points="50.00,21.00 54.92,31.65 64.50,24.89 63.44,36.56 75.11,35.50 68.35,45.08 79.00,50.00 68.35,54.92 75.11,64.50 63.44,63.44 64.50,75.11 54.92,68.35 50.00,79.00 45.08,68.35 35.50,75.11 36.56,63.44 24.89,64.50 31.65,54.92 21.00,50.00 31.65,45.08 24.89,35.50 36.56,36.56 35.50,24.89 45.08,31.65"
      fill="currentColor"
    />
  ),
  // 愛心
  heart: (
    <path
      d="M50 35 C45 29.5 37 28.5 31.5 32 C25.5 36 24.5 44 27 51.5 C30.5 62 40 69.5 50 69.5 C60 69.5 69.5 62 73 51.5 C75.5 44 74.5 36 68.5 32 C63 28.5 55 29.5 50 35 Z"
      fill="currentColor"
    />
  ),
  // 幸運草
  clover: (
    <>
      <circle cx="50" cy="37" r="12" fill="currentColor" />
      <circle cx="63" cy="50" r="12" fill="currentColor" />
      <circle cx="50" cy="63" r="12" fill="currentColor" />
      <circle cx="37" cy="50" r="12" fill="currentColor" />
      <circle cx="50" cy="50" r="10" fill="currentColor" />
    </>
  ),
  // 閃電
  bolt: (
    <polygon
      points="57,22 32,55 48,55 43,78 68,45 52,45"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="4"
      strokeLinejoin="round"
    />
  ),
  // 蝴蝶結
  bow: (
    <>
      <polygon
        points="26,31 50,50 26,69"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinejoin="round"
      />
      <polygon
        points="74,31 50,50 74,69"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinejoin="round"
      />
      <circle cx="50" cy="50" r="7" fill="currentColor" />
    </>
  ),
  // 葉形
  leaf: (
    <path
      d="M27 73 L27 50 A23 23 0 0 1 50 27 L73 27 L73 50 A23 23 0 0 1 50 73 Z"
      fill="currentColor"
    />
  ),
  // 雙半圓
  halves: (
    <>
      <path d="M25 48 A25 25 0 0 1 75 48 Z" fill="currentColor" />
      <path d="M25 54 A25 25 0 0 0 75 54 Z" fill="currentColor" />
    </>
  ),
  // 新月
  moon: (
    <path
      d="M50.04 21.00 A29 29 0 1 0 78.04 57.40 A23 23 0 0 1 50.04 21.00 Z"
      fill="currentColor"
    />
  ),
  // 六瓣花
  petals: (
    <>
      <ellipse
        cx="50"
        cy="34"
        rx="8"
        ry="15"
        transform="rotate(0 50 50)"
        fill="currentColor"
      />
      <ellipse
        cx="50"
        cy="34"
        rx="8"
        ry="15"
        transform="rotate(60 50 50)"
        fill="currentColor"
      />
      <ellipse
        cx="50"
        cy="34"
        rx="8"
        ry="15"
        transform="rotate(120 50 50)"
        fill="currentColor"
      />
      <ellipse
        cx="50"
        cy="34"
        rx="8"
        ry="15"
        transform="rotate(180 50 50)"
        fill="currentColor"
      />
      <ellipse
        cx="50"
        cy="34"
        rx="8"
        ry="15"
        transform="rotate(240 50 50)"
        fill="currentColor"
      />
      <ellipse
        cx="50"
        cy="34"
        rx="8"
        ry="15"
        transform="rotate(300 50 50)"
        fill="currentColor"
      />
      <circle cx="50" cy="50" r="10" fill="currentColor" />
    </>
  ),
}

// size: 96 profile page, 64 project cards and reviews, 48 recommended QA and
// invite lists, 40 header account button, 32 dropdowns and small lists.
// label: only when no name is shown next to it (read by screen readers);
// next to a name, leave it out and the avatar is decoration.
export function Avatar({
  shape,
  role,
  size = 40,
  label,
}: {
  shape: AvatarShape
  role: 'owner' | 'tester'
  size?: 96 | 64 | 48 | 40 | 32
  label?: string
}) {
  return (
    <>
      <svg
        viewBox="0 0 100 100"
        width={size}
        height={size}
        className="block flex-none"
      >
        <circle cx="50" cy="50" r="50" fill={ROLE_COLORS[role].background} />
        <g color={ROLE_COLORS[role].shape}>{SHAPES[shape] ?? SHAPES.scallop}</g>
      </svg>
      {label && <span className="sr-only">{label}</span>}
    </>
  )
}
