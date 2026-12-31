import { useCallback, useEffect, useRef, useState } from 'react';
import { Home, Play, RotateCcw, Trophy } from 'lucide-react';
import { ControlsModal } from './components/ControlsModal';
import { DrivingHud, type DrivingInputPatch } from './components/DrivingHud';
import { GarageModal } from './components/GarageModal';
import { HomeOverlay } from './components/HomeOverlay';
import { LeaderboardModal } from './components/LeaderboardModal';
import { RouteMapModal } from './components/RouteMapModal';
import { SettingsModal } from './components/SettingsModal';
import { RADIO_STATIONS } from './data/radio';
import { getRouteDef } from './data/routes';
import { loadLeaderboard, loadSettings, saveLeaderboardEntry, saveSettings } from './data/storage';
import { getVehicleDef } from './data/vehicles';
import { YemenSimulatorEngine } from './game/engine';
import type { GameSettings, HudSnapshot, LeaderboardEntry, TimeMode, WeatherMode } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  screen: 'home',
  speedKmh: 0,
  gear: 'N',
  rpmRatio: 0,
  damagePct: 0,
  fuelPct: 100,
  distanceDoneM: 0,
  totalDistanceM: 4200,
  progressRatio: 0,
  lap: 1,
  totalLaps: 2,
  elapsedSec: 0,
  nextStationName: 'محطة حزيز',
  nextStationDistM: 350,
  headingDeg: 0,
  cameraAngle: 'chase',
  inFuelZone: false,
  finishReason: 'none',
  roadOffsetNorm: 0.35,
  elevationM: 2250,
  trafficRel: [],
};

const TIME_ORDER: TimeMode[] = ['day', 'sunset', 'night'];
const WEATHER_ORDER: WeatherMode[] = ['clear', 'dust', 'rain'];

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<YemenSimulatorEngine | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() => loadLeaderboard());

  const [showRouteMap, setShowRouteMap] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      engineRef.current?.applySettings(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new YemenSimulatorEngine(
      el,
      settingsRef.current,
      (snap) => setHud(snap),
      (elapsedSec, damagePct) => {
        const cur = settingsRef.current;
        const veh = getVehicleDef(cur.selectedVehicle);
        const route = getRouteDef(cur.selectedRoute);
        saveLeaderboardEntry({
          routeId: route.id,
          playerName: cur.playerName.trim() || 'سائق يمني',
          vehicleName: veh.name,
          timeSec: elapsedSec,
          damagePct,
          dateLabel: route.region,
        });
        setLeaderboard(loadLeaderboard());
      },
    );

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleInputChange = useCallback((patch: DrivingInputPatch) => {
    const eng = engineRef.current;
    if (!eng) return;
    if (patch.gas !== undefined) eng.input.gas = patch.gas;
    if (patch.brake !== undefined) eng.input.brake = patch.brake;
    if (patch.leftBtn !== undefined) eng.input.leftBtn = patch.leftBtn;
    if (patch.rightBtn !== undefined) eng.input.rightBtn = patch.rightBtn;
    if (patch.steerAxis !== undefined) eng.input.steerAxis = patch.steerAxis;
  }, []);

  const handleCycleTimeWeather = useCallback(() => {
    const cur = settingsRef.current;
    const wIdx = WEATHER_ORDER.indexOf(cur.weather);
    if (wIdx < WEATHER_ORDER.length - 1) {
      updateSettings({ weather: WEATHER_ORDER[wIdx + 1] });
    } else {
      const tIdx = TIME_ORDER.indexOf(cur.timeMode);
      updateSettings({
        timeMode: TIME_ORDER[(tIdx + 1) % TIME_ORDER.length],
        weather: 'clear',
      });
    }
  }, [updateSettings]);

  const handleCycleRadio = useCallback(() => {
    const cur = settingsRef.current;
    if (!cur.musicEnabled || cur.muted) {
      updateSettings({ musicEnabled: true, muted: false });
      return;
    }
    const nextIdx = (cur.radioIndex + 1) % RADIO_STATIONS.length;
    updateSettings({ radioIndex: nextIdx });
  }, [updateSettings]);

  const activeRoute = getRouteDef(settings.selectedRoute);

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-[#100d1c]" dir="rtl">
      {/* Live 3D WebGL viewport */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full z-0" />

      {/* WebGL unavailable fallback */}
      {hud.screen === 'webgl_error' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-[#100d1c]">
          <div className="max-w-sm rounded-2xl bg-[#181d2c] border border-amber-300/35 p-6 text-center space-y-3">
            <h1 className="text-xl font-extrabold text-amber-300">تعذر تشغيل الرسوم ثلاثية الأبعاد</h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              متصفحك لا يدعم WebGL حالياً أو أن تسريع الرسوم متوقف. يرجى تفعيل تسريع العتاد أو استخدام متصفح حديث.
            </p>
          </div>
        </div>
      )}

      {/* Home Screen Overlay */}
      {hud.screen === 'home' && (
        <HomeOverlay
          settings={settings}
          onPlayerNameChange={(playerName) => updateSettings({ playerName })}
          onStartTrip={() => engineRef.current?.startNewTrip()}
          onOpenRouteMap={() => setShowRouteMap(true)}
          onOpenGarage={() => engineRef.current?.setScreen('garage')}
          onOpenSettings={() => setShowSettings(true)}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
          onOpenControls={() => setShowControls(true)}
          onCycleTimeWeather={handleCycleTimeWeather}
        />
      )}

      {/* 3D Garage Customization */}
      {hud.screen === 'garage' && (
        <GarageModal
          settings={settings}
          onChangeDraft={updateSettings}
          onSaveAndClose={() => engineRef.current?.setScreen('home')}
          onZoom={(delta) => engineRef.current?.zoomGarage(delta)}
        />
      )}

      {/* Driving HUD */}
      {hud.screen === 'driving' && (
        <DrivingHud
          hud={hud}
          settings={settings}
          onInputChange={handleInputChange}
          onCycleCamera={() => engineRef.current?.cycleCamera()}
          onCycleRadio={handleCycleRadio}
          onPause={() => engineRef.current?.setScreen('paused')}
          onHonk={() => engineRef.current?.honk()}
        />
      )}

      {/* Pause Modal */}
      {hud.screen === 'paused' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/62">
          <div className="w-full max-w-xs rounded-2xl bg-[#141824] border border-amber-300/35 p-5 space-y-3 text-center shadow-2xl">
            <h2 className="text-xl font-extrabold text-amber-300">إيقاف مؤقت</h2>
            <p className="text-xs text-slate-300">
              {activeRoute.name} · الوقت {fmtTime(hud.elapsedSec)}
            </p>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => engineRef.current?.setScreen('driving')}
                className="w-full py-2.5 rounded-xl bg-[#f4c542] text-[#171209] font-extrabold text-sm flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>متابعة القيادة</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.startNewTrip()}
                className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>إعادة الرحلة</span>
              </button>
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="w-full py-2.5 rounded-xl bg-white/8 hover:bg-white/14 text-slate-200 font-bold text-sm"
              >
                الإعدادات والراديو
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setScreen('home')}
                className="w-full py-2.5 rounded-xl bg-white/8 hover:bg-white/14 text-slate-200 font-bold text-sm flex items-center justify-center gap-2"
              >
                <Home className="w-4 h-4" />
                <span>القائمة الرئيسية</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Trip Completed / Wrecked Modal */}
      {hud.screen === 'finished' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/68">
          <div className="w-full max-w-sm rounded-2xl bg-[#141824] border border-amber-300/40 p-6 space-y-4 text-center shadow-2xl">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl font-extrabold text-amber-300">
                {hud.finishReason === 'completed' ? 'وصلت بالسلامة!' : 'تعطلت المركبة'}
              </h2>
              <p className="text-xs text-slate-300 mt-1">{activeRoute.name}</p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-center bg-black/30 rounded-xl p-3 border border-white/10 tabular">
              <div>
                <div className="text-[11px] text-slate-400">زمن الرحلة</div>
                <div className="text-lg font-extrabold text-white font-speed">{fmtTime(hud.elapsedSec)}</div>
              </div>
              <div className="border-r border-white/10">
                <div className="text-[11px] text-slate-400">نسبة الضرر</div>
                <div className={`text-lg font-extrabold ${hud.damagePct > 50 ? 'text-rose-400' : 'text-emerald-300'}`}>
                  {hud.damagePct}%
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => engineRef.current?.startNewTrip()}
                className="py-2.5 rounded-xl bg-[#f4c542] text-[#171209] font-extrabold text-sm flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                <span>إعادة الرحلة</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setScreen('home')}
                className="py-2.5 rounded-xl bg-white/10 text-white font-bold text-sm flex items-center justify-center gap-1.5"
              >
                <Home className="w-4 h-4" />
                <span>الرئيسية</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sub-Modals */}
      {showRouteMap && (
        <RouteMapModal
          selectedRoute={settings.selectedRoute}
          onSelect={(selectedRoute) => updateSettings({ selectedRoute })}
          onClose={() => setShowRouteMap(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={settings}
          onUpdate={updateSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showControls && (
        <ControlsModal
          settings={settings}
          onUpdate={updateSettings}
          onClose={() => setShowControls(false)}
        />
      )}

      {showLeaderboard && (
        <LeaderboardModal
          entries={leaderboard}
          onClose={() => setShowLeaderboard(false)}
        />
      )}
    </div>
  );
}

export default App;
