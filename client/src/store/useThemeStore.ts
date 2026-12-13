import { create } from 'zustand';

type ThemeMode = 'dark' | 'light';

interface ThemeState {
  mode: ThemeMode;
  festiveMode: boolean;
  toggleTheme: () => void;
  setMode: (mode: ThemeMode) => void;
  toggleFestiveMode: () => void;
}

const getInitialMode = (): ThemeMode => {
  const saved = localStorage.getItem('vmax_theme') as ThemeMode;
  if (saved) return saved;
  // Default to 'light' since user requested a bright, non-dark design default
  return 'light';
};

const applyThemeClass = (theme: ThemeMode) => {
  if (typeof document !== 'undefined') {
    if (theme === 'light') {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
    } else {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    }
  }
};

const getInitialFestiveMode = (): boolean => {
  try {
    const saved = localStorage.getItem('vmax_festive');
    if (saved !== null) return saved === '1';
  } catch {
    /* noop */
  }
  return true;
};

const initialMode = getInitialMode();
applyThemeClass(initialMode);

export const useThemeStore = create<ThemeState>((set) => ({
  mode: initialMode,
  festiveMode: getInitialFestiveMode(),
  toggleTheme: () => set((state) => {
    const nextMode = state.mode === 'dark' ? 'light' : 'dark';
    localStorage.setItem('vmax_theme', nextMode);
    applyThemeClass(nextMode);
    return { mode: nextMode };
  }),
  setMode: (mode) => {
    localStorage.setItem('vmax_theme', mode);
    applyThemeClass(mode);
    set({ mode });
  },
  toggleFestiveMode: () => set((state) => {
    const next = !state.festiveMode;
    try {
      localStorage.setItem('vmax_festive', next ? '1' : '0');
    } catch {
      /* noop */
    }
    return { festiveMode: next };
  }),
}));
