export type GameScreen = 'home' | 'garage' | 'driving' | 'paused' | 'finished' | 'webgl_error';
export type VehicleId = 'ghmarah2026' | 'hilux' | 'shas' | 'bus' | 'dina' | 'bike';
export type VehicleLoadout = 'rally' | 'empty' | 'trip';
export type RouteId = 'haziz_mabar' | 'uqbat_tharah' | 'hayjat_alabd';
export type GraphicsQuality = 'perf' | 'auto' | 'balanced' | 'high';
export type ControlScheme = 'arrows' | 'tilt' | 'joystick' | 'thumbArc' | 'wheel';
export type WeatherMode = 'clear' | 'dust' | 'rain';
export type TimeMode = 'day' | 'sunset' | 'night';
export type CameraAngle = 'chase' | 'far' | 'hood' | 'cinematic';

export interface VehicleDef {
  id: VehicleId;
  name: string;
  tagline: string;
  glbPath: string;
  speedRating: number; // 0-100 UI bar
  brakeRating: number;
  handlingRating: number;
  maxSpeedMs: number;
  accel: number;
  brakePower: number;
  turnRate: number;
  width: number;
  length: number;
  maxHp: number;
}

export interface ColorSwatch {
  id: string;
  name: string;
  hex: number;
  css: string;
}

export interface RouteStation {
  name: string;
  progress: number; // 0..1 along route
  hasFuel?: boolean;
}

export interface RouteDef {
  id: RouteId;
  name: string;
  region: string;
  distanceKm: number;
  laps: number;
  elevationDropM: number;
  difficulty: string;
  description: string;
  mapX: number; // 0..100 SVG coord on Yemen map
  mapY: number;
  stations: RouteStation[];
  curveAmp: number;
  curveFreq: number;
  roadHalfWidth: number;
  palette: {
    ground: number;
    rock: number;
    fogDay: number;
    fogSunset: number;
    fogNight: number;
  };
}

export interface RadioStation {
  id: string;
  name: string;
  subtitle: string;
  freq: string;
  audioUrl?: string; // optional real MP3/OGG path under /assets/audio/radio/
  synthScale: number[]; // fallback Web Audio API frequencies
  tempoMs: number;
}

export interface GameSettings {
  playerName: string;
  quality: GraphicsQuality;
  autoBrake: boolean;
  musicEnabled: boolean;
  muted: boolean;
  radioIndex: number;
  controlScheme: ControlScheme;
  swapPedals: boolean;
  timeMode: TimeMode;
  weather: WeatherMode;
  selectedVehicle: VehicleId;
  selectedColorIdx: number;
  selectedLoadout: VehicleLoadout;
  selectedRoute: RouteId;
}

export interface LeaderboardEntry {
  routeId: RouteId;
  playerName: string;
  vehicleName: string;
  timeSec: number;
  damagePct: number;
  dateLabel: string;
}

export interface HudSnapshot {
  screen: GameScreen;
  speedKmh: number;
  gear: string;
  rpmRatio: number;
  damagePct: number;
  fuelPct: number;
  distanceDoneM: number;
  totalDistanceM: number;
  progressRatio: number;
  lap: number;
  totalLaps: number;
  elapsedSec: number;
  nextStationName: string;
  nextStationDistM: number;
  headingDeg: number;
  cameraAngle: CameraAngle;
  inFuelZone: boolean;
  finishReason: 'none' | 'completed' | 'wrecked';
  roadOffsetNorm: number; // -1..1 for mini highway compass
  elevationM: number;
  trafficRel: Array<{ dx: number; dz: number }>;
}
