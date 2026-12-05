import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { BUILTIN_PRESETS } from '../engine/presets';
import { DEFAULT_DONUT_PROFILES } from '../engine/registry';
import type { ConversionPreset, DonutProfile, FormatCategory } from '../engine/types';
import { readLocalJson, writeLocalJson } from '../lib/storage';

export type ThemeMode = 'light' | 'dark';

export interface UserPreferences {
  theme: ThemeMode;
  accent: string;
  donutOpacity: number;
  favorites: string[];
  recentToolIds: string[];
  collectDroppedInList: boolean;
  autoZipBatch: boolean;
  donutProfiles: Record<FormatCategory | 'universal', DonutProfile>;
  presets: ConversionPreset[];
}

const STORAGE_KEY = 'velonx.preferences.v1';

const DEFAULT_PREFS: UserPreferences = {
  theme: typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
  accent: '#ff8a3d',
  donutOpacity: 0.96,
  favorites: ['image-converter', 'pdf-merge', 'json-formatter'],
  recentToolIds: [],
  collectDroppedInList: false,
  autoZipBatch: true,
  donutProfiles: DEFAULT_DONUT_PROFILES,
  presets: BUILTIN_PRESETS,
};

interface PreferencesContextValue {
  prefs: UserPreferences;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setAccent: (color: string) => void;
  setDonutOpacity: (opacity: number) => void;
  toggleFavorite: (toolId: string) => void;
  recordToolUse: (toolId: string) => void;
  setCollectDroppedInList: (val: boolean) => void;
  setAutoZipBatch: (val: boolean) => void;
  updateDonutProfile: (cat: FormatCategory | 'universal', profile: DonutProfile) => void;
  resetDonutProfile: (cat: FormatCategory | 'universal') => void;
  addOrUpdatePreset: (preset: ConversionPreset) => void;
  deletePreset: (id: string) => void;
  importPresets: (incoming: ConversionPreset[]) => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

const HEX_COLOR_RE = /^#[0-9a-f]{3,8}$/i;
const LEGACY_BLUE_ACCENTS = new Set(['#2f4ef0', '#7e96ff', '#007aff', '#0a84ff']);

function sanitizeAccent(color: unknown, fallback: string): string {
  if (typeof color !== 'string' || !HEX_COLOR_RE.test(color)) return fallback;
  return LEGACY_BLUE_ACCENTS.has(color.toLowerCase()) ? fallback : color;
}

function accentForeground(hex: string): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.slice(0, 6);
  if (full.length !== 6) return '#101010';
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luma > 0.36 ? '#101010' : '#ffffff';
}

function clampOpacity(val: unknown, fallback = 0.96): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(1, Math.max(0.5, val));
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<UserPreferences>(() => {
    const saved = readLocalJson<Partial<UserPreferences>>(STORAGE_KEY, {});
    return {
      ...DEFAULT_PREFS,
      ...saved,
      accent: sanitizeAccent(saved.accent, DEFAULT_PREFS.accent),
      donutOpacity: clampOpacity(saved.donutOpacity, DEFAULT_PREFS.donutOpacity),
      donutProfiles: {
        ...DEFAULT_DONUT_PROFILES,
        ...(saved.donutProfiles ?? {}),
      },
      presets: saved.presets?.length ? saved.presets : BUILTIN_PRESETS,
    };
  });

  useEffect(() => {
    writeLocalJson(STORAGE_KEY, prefs);
    const safeAccent = sanitizeAccent(prefs.accent, DEFAULT_PREFS.accent);
    const safeOpacity = clampOpacity(prefs.donutOpacity, DEFAULT_PREFS.donutOpacity);
    document.documentElement.setAttribute('data-theme', prefs.theme);
    document.documentElement.style.setProperty('--accent', safeAccent);
    document.documentElement.style.setProperty('--accent-fg', accentForeground(safeAccent));
    document.documentElement.style.setProperty('--focus', safeAccent);
    document.documentElement.style.setProperty('--donut-opacity', String(safeOpacity));
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', prefs.theme === 'dark' ? '#101010' : '#f7f3ee');
  }, [prefs]);

  const setTheme = useCallback((theme: ThemeMode) => {
    setPrefs((p) => ({
      ...p,
      theme,
    }));
  }, []);

  const toggleTheme = useCallback(() => {
    setPrefs((p) => ({
      ...p,
      theme: p.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const setAccent = useCallback((accent: string) => {
    if (!HEX_COLOR_RE.test(accent)) return;
    setPrefs((p) => ({ ...p, accent }));
  }, []);
  const setDonutOpacity = useCallback((donutOpacity: number) => {
    setPrefs((p) => ({ ...p, donutOpacity: clampOpacity(donutOpacity) }));
  }, []);

  const toggleFavorite = useCallback((toolId: string) => {
    setPrefs((p) => ({
      ...p,
      favorites: p.favorites.includes(toolId) ? p.favorites.filter((id) => id !== toolId) : [...p.favorites, toolId],
    }));
  }, []);

  const recordToolUse = useCallback((toolId: string) => {
    setPrefs((p) => ({
      ...p,
      recentToolIds: [toolId, ...p.recentToolIds.filter((id) => id !== toolId)].slice(0, 8),
    }));
  }, []);

  const setCollectDroppedInList = useCallback((collectDroppedInList: boolean) => {
    setPrefs((p) => ({ ...p, collectDroppedInList }));
  }, []);

  const setAutoZipBatch = useCallback((autoZipBatch: boolean) => {
    setPrefs((p) => ({ ...p, autoZipBatch }));
  }, []);

  const updateDonutProfile = useCallback((cat: FormatCategory | 'universal', profile: DonutProfile) => {
    setPrefs((p) => ({
      ...p,
      donutProfiles: { ...p.donutProfiles, [cat]: profile },
    }));
  }, []);

  const resetDonutProfile = useCallback((cat: FormatCategory | 'universal') => {
    setPrefs((p) => ({
      ...p,
      donutProfiles: { ...p.donutProfiles, [cat]: DEFAULT_DONUT_PROFILES[cat] },
    }));
  }, []);

  const addOrUpdatePreset = useCallback((preset: ConversionPreset) => {
    setPrefs((p) => {
      const exists = p.presets.some((x) => x.id === preset.id);
      return {
        ...p,
        presets: exists ? p.presets.map((x) => (x.id === preset.id ? preset : x)) : [preset, ...p.presets],
      };
    });
  }, []);

  const deletePreset = useCallback((id: string) => {
    setPrefs((p) => ({
      ...p,
      presets: p.presets.filter((x) => x.id !== id || x.builtIn),
    }));
  }, []);

  const importPresets = useCallback((incoming: ConversionPreset[]) => {
    setPrefs((p) => {
      const ids = new Set(p.presets.map((x) => x.id));
      const merged = [...p.presets];
      for (const item of incoming) {
        if (!ids.has(item.id)) merged.push(item);
      }
      return { ...p, presets: merged };
    });
  }, []);

  return (
    <PreferencesContext.Provider
      value={{
        prefs,
        setTheme,
        toggleTheme,
        setAccent,
        setDonutOpacity,
        toggleFavorite,
        recordToolUse,
        setCollectDroppedInList,
        setAutoZipBatch,
        updateDonutProfile,
        resetDonutProfile,
        addOrUpdatePreset,
        deletePreset,
        importPresets,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}
