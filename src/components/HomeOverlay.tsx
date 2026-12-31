import { CloudSun, Compass, Gamepad2, MapPin, Play, Settings, Trophy, Warehouse } from 'lucide-react';
import { getRouteDef } from '../data/routes';
import { getVehicleDef } from '../data/vehicles';
import type { GameSettings, TimeMode, WeatherMode } from '../game/types';

interface HomeOverlayProps {
  settings: GameSettings;
  onPlayerNameChange: (name: string) => void;
  onStartTrip: () => void;
  onOpenRouteMap: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onOpenLeaderboard: () => void;
  onOpenControls: () => void;
  onCycleTimeWeather: () => void;
}

const TIME_LBL: Record<TimeMode, string> = { day: 'نهار', sunset: 'غروب', night: 'ليل' };
const WEATHER_LBL: Record<WeatherMode, string> = { clear: 'صافٍ', dust: 'غبار', rain: 'مطر' };

export function HomeOverlay({
  settings,
  onPlayerNameChange,
  onStartTrip,
  onOpenRouteMap,
  onOpenGarage,
  onOpenSettings,
  onOpenLeaderboard,
  onOpenControls,
  onCycleTimeWeather,
}: HomeOverlayProps) {
  const route = getRouteDef(settings.selectedRoute);
  const veh = getVehicleDef(settings.selectedVehicle);
  const nearestStation = route.stations[0]?.name || 'محطة حزيز';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3.5 sm:p-5">
      {/* Top Bar: Player Name (Right in RTL) & Settings Button (Left in RTL) */}
      <header className="flex items-center justify-between gap-3">
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl bg-[#12151f]/82 border border-amber-300/25 px-3 py-1.5 shadow-lg">
          <span className="text-amber-400 text-xs font-extrabold whitespace-nowrap">السائق:</span>
          <input
            type="text"
            value={settings.playerName}
            maxLength={18}
            aria-label="اسم اللاعب"
            onChange={(e) => onPlayerNameChange(e.target.value)}
            className="bg-transparent text-white text-sm font-bold w-28 sm:w-36 focus:outline-none placeholder:text-slate-400"
            placeholder="اسمك..."
          />
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <span className="hidden sm:inline-block text-sm font-extrabold text-amber-300 tracking-wide px-2">
            محاكي اليمن — طريق معبر
          </span>
          <button
            type="button"
            aria-label="الإعدادات"
            onClick={onOpenSettings}
            className="w-10 h-10 rounded-xl bg-[#12151f]/82 border border-white/15 text-slate-100 flex items-center justify-center hover:border-amber-300/60 shadow-lg"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Middle Area: Left-aligned Info & Actions Panel (keeps 3D vehicle unobstructed on right!) */}
      <div className="flex items-center justify-end w-full" dir="ltr">
        <div dir="rtl" className="pointer-events-auto w-full max-w-[300px] sm:max-w-[325px] rounded-2xl bg-[#12151f]/84 border border-amber-300/30 p-4 space-y-3 shadow-2xl mr-auto sm:ml-0">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-amber-300/90 flex items-center gap-1">
                <Compass className="w-3.5 h-3.5" />
                {route.region}
              </span>
              <span className="text-[11px] font-bold text-slate-300">{veh.name}</span>
            </div>
            <h1 className="text-2xl font-extrabold text-white mt-0.5 leading-tight">{route.name}</h1>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center bg-black/30 rounded-xl p-2 border border-white/10">
            <div>
              <div className="text-[10px] text-slate-400">المسافة</div>
              <div className="text-sm font-extrabold text-amber-300 tabular">{route.distanceKm} كم</div>
            </div>
            <div className="border-x border-white/10">
              <div className="text-[10px] text-slate-400">اللفات</div>
              <div className="text-sm font-extrabold text-white tabular">{route.laps}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">الهبوط</div>
              <div className="text-sm font-extrabold text-sky-300 tabular">{route.elevationDropM}م</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenRouteMap}
              className="py-2.5 px-3 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-white text-sm font-bold flex items-center justify-center gap-1.5"
            >
              <MapPin className="w-4 h-4 text-amber-300" />
              <span>الطريق</span>
            </button>
            <button
              type="button"
              onClick={onOpenGarage}
              className="py-2.5 px-3 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-white text-sm font-bold flex items-center justify-center gap-1.5"
            >
              <Warehouse className="w-4 h-4 text-amber-300" />
              <span>الكراج</span>
            </button>
          </div>

          {/* Primary Yellow CTA "كمّل الرحلة" + Nearest Station */}
          <button
            type="button"
            onClick={onStartTrip}
            className="w-full py-3.5 px-4 rounded-xl bg-[#f4c542] hover:bg-[#ffcf4f] text-[#171209] font-extrabold text-base shadow-lg flex flex-col items-center justify-center gap-0.5 active:scale-[0.98] transition-transform"
          >
            <span className="flex items-center gap-1.5">
              <Play className="w-4 h-4 fill-current" />
              كمّل الرحلة
            </span>
            <span className="text-[11px] font-bold opacity-80">أقرب محطة: {nearestStation}</span>
          </button>
        </div>
      </div>

      {/* Bottom Quick Bar */}
      <footer className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
        <button
          type="button"
          onClick={onCycleTimeWeather}
          className="pointer-events-auto rounded-xl bg-[#12151f]/82 border border-white/15 hover:border-amber-300/50 px-3.5 py-2 text-xs font-bold text-slate-100 flex items-center gap-2 shadow-lg"
        >
          <CloudSun className="w-4 h-4 text-amber-300" />
          <span>{TIME_LBL[settings.timeMode]} · {WEATHER_LBL[settings.weather]}</span>
        </button>

        <button
          type="button"
          onClick={onOpenLeaderboard}
          className="pointer-events-auto rounded-xl bg-[#12151f]/82 border border-white/15 hover:border-amber-300/50 px-3.5 py-2 text-xs font-bold text-slate-100 flex items-center gap-2 shadow-lg"
        >
          <Trophy className="w-4 h-4 text-amber-300" />
          <span>الترتيب</span>
        </button>

        <button
          type="button"
          onClick={onOpenControls}
          className="pointer-events-auto rounded-xl bg-[#12151f]/82 border border-white/15 hover:border-amber-300/50 px-3.5 py-2 text-xs font-bold text-slate-100 flex items-center gap-2 shadow-lg"
        >
          <Gamepad2 className="w-4 h-4 text-amber-300" />
          <span>طريقة التحكم</span>
        </button>
      </footer>
    </div>
  );
}
