export const THEME = {
  colors: {
    primary: '#4F46E5', // Deep Indigo
    primaryLight: '#6366F1',
    accentCyan: '#06B6D4',
    accentEmerald: '#10B981',
    warningAmber: '#F59E0B',
    dangerRed: '#EF4444',
  },
  fonts: {
    sans: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  },
  spacing: {
    gridUnit: 8,
    cardPadding: '20px',
    sectionGap: '24px',
  },
  radii: {
    card: '20px',
    panel: '24px',
    control: '12px',
  },
  motion: {
    easeOutExpo: [0.16, 1, 0.3, 1] as const,
    springSnappy: { type: 'spring' as const, stiffness: 420, damping: 30 },
    springGentle: { type: 'spring' as const, stiffness: 280, damping: 26 },
    fast: 0.16,
    normal: 0.24,
    slow: 0.36,
  },
} as const;
