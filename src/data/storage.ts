import type { GameSettings, LeaderboardEntry } from '../game/types';

const SETTINGS_KEY = 'yemen_mabar_settings_v1';
const BOARD_KEY = 'yemen_mabar_leaderboard_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  playerName: 'سائق يمني',
  quality: 'auto',
  autoBrake: true,
  musicEnabled: true,
  muted: false,
  radioIndex: 0,
  controlScheme: 'arrows',
  swapPedals: false,
  timeMode: 'sunset',
  weather: 'clear',
  selectedVehicle: 'ghmarah2026',
  selectedColorIdx: 0,
  selectedLoadout: 'trip',
  selectedRoute: 'haziz_mabar',
};

export function loadSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

const SEED_ENTRIES: LeaderboardEntry[] = [
  { routeId: 'haziz_mabar', playerName: 'أبو صقر', vehicleName: 'غمارة 2026', timeSec: 174, damagePct: 6, dateLabel: 'ذمار' },
  { routeId: 'haziz_mabar', playerName: 'محمد اليافعي', vehicleName: 'هايلكس', timeSec: 188, damagePct: 12, dateLabel: 'صنعاء' },
  { routeId: 'uqbat_tharah', playerName: 'وليد البيضاني', vehicleName: 'شاص / لاندكروزر', timeSec: 215, damagePct: 9, dateLabel: 'البيضاء' },
  { routeId: 'hayjat_alabd', playerName: 'سالم التعزي', vehicleName: 'هايلكس', timeSec: 268, damagePct: 14, dateLabel: 'تعز' },
];

export function loadLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = window.localStorage.getItem(BOARD_KEY);
    if (!raw) return SEED_ENTRIES;
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr) || arr.length === 0) return SEED_ENTRIES;
    return arr;
  } catch {
    return SEED_ENTRIES;
  }
}

export function saveLeaderboardEntry(entry: LeaderboardEntry): void {
  try {
    const list = loadLeaderboard();
    list.push(entry);
    list.sort((a, b) => a.timeSec - b.timeSec);
    window.localStorage.setItem(BOARD_KEY, JSON.stringify(list.slice(0, 20)));
  } catch {
    // ignore
  }
}
