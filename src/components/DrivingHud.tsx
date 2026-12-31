import { useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Fuel,
  Megaphone,
  Pause,
  Radio,
  ShieldAlert,
  Smartphone,
} from 'lucide-react';
import { RADIO_STATIONS } from '../data/radio';
import type { CameraAngle, GameSettings, HudSnapshot } from '../game/types';

export interface DrivingInputPatch {
  gas?: boolean;
  brake?: boolean;
  leftBtn?: boolean;
  rightBtn?: boolean;
  steerAxis?: number;
}

interface DrivingHudProps {
  hud: HudSnapshot;
  settings: GameSettings;
  onInputChange: (patch: DrivingInputPatch) => void;
  onCycleCamera: () => void;
  onCycleRadio: () => void;
  onPause: () => void;
  onHonk: () => void;
}

const CAM_LABELS: Record<CameraAngle, string> = {
  chase: 'قريبة',
  far: 'بعيدة',
  hood: 'كبوت',
  cinematic: 'سينمائية',
};

function fmtTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function DrivingHud({
  hud,
  settings,
  onInputChange,
  onCycleCamera,
  onCycleRadio,
  onPause,
  onHonk,
}: DrivingHudProps) {
  const [joyOffset, setJoyOffset] = useState(0); // -1..1 visual
  const [wheelDeg, setWheelDeg] = useState(0);
  const [arcPct, setArcPct] = useState(0); // -1..1
  const [tiltGranted, setTiltGranted] = useState<boolean>(() => {
    const dev = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    return typeof dev?.requestPermission !== 'function';
  });

  const joyTrackRef = useRef<HTMLDivElement | null>(null);
  const joyActiveRef = useRef(false);
  const arcTrackRef = useRef<HTMLDivElement | null>(null);
  const arcActiveRef = useRef(false);
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const wheelActiveRef = useRef(false);

  const station = RADIO_STATIONS[settings.radioIndex % RADIO_STATIONS.length];
  const radioOn = settings.musicEnabled && !settings.muted;

  const updateJoystick = (clientX: number) => {
    const el = joyTrackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const maxR = Math.max(24, rect.width * 0.42);
    const axis = Math.max(-1, Math.min(1, (clientX - cx) / maxR));
    setJoyOffset(axis);
    onInputChange({ steerAxis: axis });
  };

  const updateThumbArc = (clientX: number) => {
    const el = arcTrackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = (clientX - rect.left) / Math.max(1, rect.width);
    const axis = Math.max(-1, Math.min(1, ratio * 2 - 1));
    setArcPct(axis);
    onInputChange({ steerAxis: axis });
  };

  const updateWheel = (clientX: number, clientY: number) => {
    const el = wheelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const angle = Math.atan2(clientX - cx, -(clientY - cy)); // 0 at top
    const axis = Math.max(-1, Math.min(1, angle / 1.35));
    setWheelDeg(axis * 95);
    onInputChange({ steerAxis: axis });
  };

  const requestTiltPermission = async () => {
    try {
      const dev = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
      if (typeof dev?.requestPermission === 'function') {
        const res = await dev.requestPermission();
        if (res === 'granted') setTiltGranted(true);
      } else {
        setTiltGranted(true);
      }
    } catch {
      // stay on fallback arrows
    }
  };

  const damageColor =
    hud.damagePct >= 70 ? 'text-rose-400' : hud.damagePct >= 35 ? 'text-amber-300' : 'text-emerald-300';
  const fuelColor = hud.fuelPct <= 20 ? 'text-rose-400' : hud.inFuelZone ? 'text-emerald-300' : 'text-amber-300';

  const gasButton = (
    <button
      type="button"
      aria-label="بنزين"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        onInputChange({ gas: true });
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onInputChange({ gas: false });
      }}
      onPointerCancel={() => onInputChange({ gas: false })}
      onPointerLeave={() => onInputChange({ gas: false })}
      className="ctrl-touch w-[72px] h-[112px] sm:w-[84px] sm:h-[128px] rounded-2xl bg-[#1a221d]/82 active:bg-emerald-500/80 border-2 border-emerald-400/60 active:scale-[0.96] transition-transform flex flex-col items-center justify-between py-3 px-2 shadow-xl"
    >
      <span className="w-8 h-1.5 rounded-full bg-emerald-300/80" />
      <span className="flex flex-col items-center gap-1">
        <span className="w-6 h-1 rounded-sm bg-white/35" />
        <span className="w-6 h-1 rounded-sm bg-white/35" />
        <span className="w-6 h-1 rounded-sm bg-white/35" />
        <span className="w-6 h-1 rounded-sm bg-white/35" />
      </span>
      <span className="text-xs font-extrabold text-emerald-200">بنزين</span>
    </button>
  );

  const brakeButton = (
    <button
      type="button"
      aria-label="فرامل"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        onInputChange({ brake: true });
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onInputChange({ brake: false });
      }}
      onPointerCancel={() => onInputChange({ brake: false })}
      onPointerLeave={() => onInputChange({ brake: false })}
      className="ctrl-touch w-[72px] h-[84px] sm:w-[84px] sm:h-[96px] rounded-2xl bg-[#271618]/82 active:bg-rose-500/85 border-2 border-rose-400/60 active:scale-[0.96] transition-transform flex flex-col items-center justify-between py-2.5 px-2 shadow-xl"
    >
      <span className="w-8 h-1.5 rounded-full bg-rose-300/85" />
      <span className="flex flex-col items-center gap-1">
        <span className="w-7 h-1 rounded-sm bg-white/30" />
        <span className="w-7 h-1 rounded-sm bg-white/30" />
      </span>
      <span className="text-xs font-extrabold text-rose-200">فرامل</span>
    </button>
  );

  const renderSteeringControl = () => {
    if (settings.controlScheme === 'joystick') {
      return (
        <div
          ref={joyTrackRef}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            e.currentTarget.setPointerCapture?.(e.pointerId);
            joyActiveRef.current = true;
            updateJoystick(e.clientX);
          }}
          onPointerMove={(e) => {
            if (!joyActiveRef.current) return;
            e.preventDefault();
            updateJoystick(e.clientX);
          }}
          onPointerUp={() => {
            joyActiveRef.current = false;
            setJoyOffset(0);
            onInputChange({ steerAxis: 0 });
          }}
          onPointerCancel={() => {
            joyActiveRef.current = false;
            setJoyOffset(0);
            onInputChange({ steerAxis: 0 });
          }}
          className="ctrl-touch relative w-36 h-20 sm:w-44 sm:h-22 rounded-full bg-[#12151f]/80 border-2 border-amber-300/45 flex items-center justify-center shadow-xl"
        >
          <span className="text-[10px] font-bold text-slate-400 pointer-events-none select-none">عصا التوجيه</span>
          <div
            style={{ transform: `translateX(${joyOffset * 42}px)` }}
            className="absolute w-14 h-14 rounded-full bg-[#f4c542]/92 border-2 border-white shadow-lg flex items-center justify-center pointer-events-none"
          >
            <div className="w-5 h-5 rounded-full bg-[#171209]/35" />
          </div>
        </div>
      );
    }

    if (settings.controlScheme === 'thumbArc') {
      return (
        <div
          ref={arcTrackRef}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            e.currentTarget.setPointerCapture?.(e.pointerId);
            arcActiveRef.current = true;
            updateThumbArc(e.clientX);
          }}
          onPointerMove={(e) => {
            if (!arcActiveRef.current) return;
            e.preventDefault();
            updateThumbArc(e.clientX);
          }}
          onPointerUp={() => {
            arcActiveRef.current = false;
            setArcPct(0);
            onInputChange({ steerAxis: 0 });
          }}
          onPointerCancel={() => {
            arcActiveRef.current = false;
            setArcPct(0);
            onInputChange({ steerAxis: 0 });
          }}
          className="ctrl-touch relative w-44 h-20 sm:w-52 sm:h-22 rounded-2xl bg-[#12151f]/80 border border-amber-300/40 flex items-center justify-center shadow-xl px-4"
        >
          <svg viewBox="0 0 180 56" className="w-full h-full pointer-events-none">
            <path
              d="M 16 44 Q 90 4 164 44"
              fill="none"
              stroke="rgba(244,197,66,0.35)"
              strokeWidth="10"
              strokeLinecap="round"
            />
            <circle
              cx={90 + arcPct * 72}
              cy={44 - (1 - arcPct * arcPct) * 20}
              r="11"
              fill="#f4c542"
              stroke="#ffffff"
              strokeWidth="3"
            />
          </svg>
        </div>
      );
    }

    if (settings.controlScheme === 'wheel') {
      return (
        <div
          ref={wheelRef}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            e.currentTarget.setPointerCapture?.(e.pointerId);
            wheelActiveRef.current = true;
            updateWheel(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!wheelActiveRef.current) return;
            e.preventDefault();
            updateWheel(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            wheelActiveRef.current = false;
            setWheelDeg(0);
            onInputChange({ steerAxis: 0 });
          }}
          onPointerCancel={() => {
            wheelActiveRef.current = false;
            setWheelDeg(0);
            onInputChange({ steerAxis: 0 });
          }}
          className="ctrl-touch relative w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#12151f]/75 border border-white/15 flex items-center justify-center shadow-xl"
        >
          <svg
            viewBox="0 0 100 100"
            className="w-24 h-24 sm:w-28 sm:h-28 pointer-events-none"
            style={{ transform: `rotate(${wheelDeg}deg)` }}
          >
            <circle cx="50" cy="50" r="42" fill="none" stroke="#e2e8f0" strokeWidth="9" />
            <circle cx="50" cy="50" r="42" fill="none" stroke="#1e293b" strokeWidth="5" strokeDasharray="10 16" />
            <path d="M12 52 L88 52 M50 52 L50 92" stroke="#cbd5e1" strokeWidth="8" strokeLinecap="round" />
            <circle cx="50" cy="50" r="11" fill="#f4c542" stroke="#0f172a" strokeWidth="3" />
            <rect x="46" y="4" width="8" height="10" rx="2" fill="#f4c542" />
          </svg>
        </div>
      );
    }

    if (settings.controlScheme === 'tilt') {
      return (
        <div className="flex flex-col items-start gap-2">
          <div className="flex items-center gap-2 rounded-xl bg-[#12151f]/82 border border-amber-300/35 px-3 py-1.5 text-[11px] font-bold text-amber-200">
            <Smartphone className="w-3.5 h-3.5" />
            <span>أمِل الجوال للتوجيه</span>
            {!tiltGranted && (
              <button
                type="button"
                onClick={requestTiltPermission}
                className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-extrabold text-[10px]"
              >
                تفعيل
              </button>
            )}
          </div>
          {/* Backup circular buttons for desktop / no gyro */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="يسار"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onInputChange({ leftBtn: true });
              }}
              onPointerUp={() => onInputChange({ leftBtn: false })}
              onPointerCancel={() => onInputChange({ leftBtn: false })}
              onPointerLeave={() => onInputChange({ leftBtn: false })}
              className="ctrl-touch w-12 h-12 rounded-full bg-[#12151f]/78 active:bg-amber-400 active:text-slate-950 border border-white/25 text-white flex items-center justify-center"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              type="button"
              aria-label="يمين"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onInputChange({ rightBtn: true });
              }}
              onPointerUp={() => onInputChange({ rightBtn: false })}
              onPointerCancel={() => onInputChange({ rightBtn: false })}
              onPointerLeave={() => onInputChange({ rightBtn: false })}
              className="ctrl-touch w-12 h-12 rounded-full bg-[#12151f]/78 active:bg-amber-400 active:text-slate-950 border border-white/25 text-white flex items-center justify-center"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>
        </div>
      );
    }

    // Default: circular arrow buttons
    return (
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="انعطاف لليسار"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            e.currentTarget.setPointerCapture?.(e.pointerId);
            onInputChange({ leftBtn: true });
          }}
          onPointerUp={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onInputChange({ leftBtn: false });
          }}
          onPointerCancel={() => onInputChange({ leftBtn: false })}
          onPointerLeave={() => onInputChange({ leftBtn: false })}
          className="ctrl-touch w-[68px] h-[68px] sm:w-[78px] sm:h-[78px] rounded-full bg-[#12151f]/80 active:bg-amber-400 active:text-slate-950 border-2 border-white/30 active:border-amber-200 text-white flex items-center justify-center shadow-xl active:scale-95 transition-transform"
        >
          <ChevronLeft className="w-9 h-9" />
        </button>
        <button
          type="button"
          aria-label="انعطاف لليمين"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            e.currentTarget.setPointerCapture?.(e.pointerId);
            onInputChange({ rightBtn: true });
          }}
          onPointerUp={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onInputChange({ rightBtn: false });
          }}
          onPointerCancel={() => onInputChange({ rightBtn: false })}
          onPointerLeave={() => onInputChange({ rightBtn: false })}
          className="ctrl-touch w-[68px] h-[68px] sm:w-[78px] sm:h-[78px] rounded-full bg-[#12151f]/80 active:bg-amber-400 active:text-slate-950 border-2 border-white/30 active:border-amber-200 text-white flex items-center justify-center shadow-xl active:scale-95 transition-transform"
        >
          <ChevronRight className="w-9 h-9" />
        </button>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-2.5 sm:p-4">
      {/* Top Row: physically Left (mini map & gauge), Center (trip progress), Right (radio / cam / pause) */}
      <div className="flex items-start justify-between gap-2 w-full" dir="ltr">
        {/* LEFT: Mini Highway Map + Compass + Digital Speedometer */}
        <div dir="rtl" className="flex items-start gap-2 pointer-events-none">
          {/* Mini Route Strip / Compass */}
          <div className="hidden xs:flex sm:flex flex-col items-center rounded-2xl bg-[#12151f]/82 border border-amber-300/25 p-1.5 shadow-lg w-[78px]">
            <div className="flex items-center justify-between w-full text-[9px] font-bold text-amber-300 px-0.5 tabular">
              <span>ش</span>
              <span>{Math.abs(hud.headingDeg)}°</span>
            </div>
            <svg viewBox="0 0 60 66" className="w-16 h-16">
              {/* Road asphalt strip */}
              <rect x="10" y="0" width="40" height="66" rx="4" fill="#232938" />
              <line x1="12" y1="0" x2="12" y2="66" stroke="#f8fafc" strokeWidth="1" strokeOpacity="0.45" />
              <line x1="48" y1="0" x2="48" y2="66" stroke="#f8fafc" strokeWidth="1" strokeOpacity="0.45" />
              <line x1="30" y1="0" x2="30" y2="66" stroke="#f4c542" strokeWidth="1.4" strokeDasharray="5 5" />
              {/* Nearby AI traffic dots */}
              {hud.trafficRel.slice(0, 6).map((t, idx) => {
                const tx = 30 + Math.max(-16, Math.min(16, (t.dx / 8) * 16));
                const ty = 46 + (t.dz / 95) * 44;
                if (ty < 2 || ty > 64) return null;
                return <circle key={idx} cx={tx} cy={ty} r="3" fill="#fb7185" />;
              })}
              {/* Player vehicle dot */}
              <rect
                x={26.5 + hud.roadOffsetNorm * 14}
                y={43}
                width="7"
                height="10"
                rx="2"
                fill="#f4c542"
                stroke="#0f172a"
                strokeWidth="1"
              />
            </svg>
            <div className="text-[9px] text-slate-300 font-bold tabular">{hud.elevationM}م</div>
          </div>

          {/* Digital Speedometer + Gear + RPM + Damage + Fuel */}
          <div className="rounded-2xl bg-[#12151f]/82 border border-amber-300/30 px-3 py-2 shadow-lg min-w-[126px] sm:min-w-[142px]">
            <div className="flex items-end justify-between gap-2" dir="ltr">
              <div>
                <div className="font-speed text-3xl sm:text-4xl font-extrabold text-white leading-none tabular">
                  {hud.speedKmh}
                </div>
                <div className="text-[9px] font-bold text-slate-400 tracking-wider mt-0.5">KM/H</div>
              </div>
              <div className="w-8 h-8 rounded-lg bg-amber-400/20 border border-amber-300/50 flex items-center justify-center font-speed text-base font-extrabold text-amber-300">
                {hud.gear}
              </div>
            </div>
            {/* RPM Bar */}
            <div className="w-full h-1.5 rounded-full bg-white/12 overflow-hidden mt-2">
              <div
                className={`h-full transition-all duration-75 ${hud.rpmRatio > 0.82 ? 'bg-rose-500' : 'bg-amber-400'}`}
                style={{ width: `${Math.round(hud.rpmRatio * 100)}%` }}
              />
            </div>
            {/* Damage % & Fuel % */}
            <div className="flex items-center justify-between gap-2 mt-1.5 text-[11px] font-extrabold tabular">
              <span className={`flex items-center gap-1 ${damageColor}`}>
                <ShieldAlert className="w-3.5 h-3.5" />
                {hud.damagePct}%
              </span>
              <span className={`flex items-center gap-1 ${fuelColor}`}>
                <Fuel className="w-3.5 h-3.5" />
                {hud.fuelPct}%
              </span>
            </div>
          </div>
        </div>

        {/* TOP CENTER: Trip Progress Bar + Timer + Next Station */}
        <div dir="rtl" className="hidden md:flex flex-col items-center gap-1.5 max-w-[360px] w-full rounded-2xl bg-[#12151f]/82 border border-white/15 px-3.5 py-2 shadow-lg">
          <div className="flex items-center justify-between w-full text-[11px] font-bold tabular">
            <span className="text-amber-300">
              لفة {hud.lap}/{hud.totalLaps}
            </span>
            <span className="text-white font-speed text-xs">{fmtTimer(hud.elapsedSec)}</span>
            <span className="text-slate-300">
              {(hud.distanceDoneM / 1000).toFixed(1)} / {(hud.totalDistanceM / 1000).toFixed(1)} كم
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-white/12 overflow-hidden">
            <div
              className="h-full bg-[#f4c542] transition-all duration-150"
              style={{ width: `${Math.round(hud.progressRatio * 100)}%` }}
            />
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold">
            <span className={hud.inFuelZone ? 'text-emerald-300' : 'text-slate-300'}>
              {hud.inFuelZone ? 'جارٍ التزود بالوقود…' : `المحطة القادمة: ${hud.nextStationName}`}
            </span>
            {!hud.inFuelZone && (
              <span className="text-amber-300 tabular">({hud.nextStationDistM}م)</span>
            )}
          </div>
        </div>

        {/* RIGHT: Radio, Camera, Pause */}
        <div dir="rtl" className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            aria-label="تبديل محطة الراديو"
            onClick={onCycleRadio}
            className="h-10 px-2.5 rounded-xl bg-[#12151f]/82 border border-white/15 hover:border-amber-300/50 text-white flex items-center gap-1.5 shadow-lg text-[11px] font-bold"
          >
            <Radio className={`w-4 h-4 ${radioOn ? 'text-amber-300' : 'text-slate-400'}`} />
            <span className="hidden sm:inline max-w-[78px] truncate">{radioOn ? station.name : 'راديو'}</span>
          </button>

          <button
            type="button"
            aria-label="زاوية الكاميرا"
            onClick={onCycleCamera}
            className="h-10 px-2.5 rounded-xl bg-[#12151f]/82 border border-white/15 hover:border-amber-300/50 text-white flex items-center gap-1.5 shadow-lg text-[11px] font-bold"
          >
            <Camera className="w-4 h-4 text-sky-300" />
            <span className="hidden sm:inline">{CAM_LABELS[hud.cameraAngle]}</span>
          </button>

          <button
            type="button"
            aria-label="إيقاف مؤقت"
            onClick={onPause}
            className="w-10 h-10 rounded-xl bg-[#12151f]/82 border border-white/15 hover:border-amber-300/50 text-white flex items-center justify-center shadow-lg"
          >
            <Pause className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Compact Mobile Trip Progress Bar (visible on small screens) */}
      <div className="flex md:hidden justify-center -mt-1">
        <div className="w-full max-w-[260px] rounded-xl bg-[#12151f]/80 border border-white/12 px-2.5 py-1 flex flex-col gap-0.5">
          <div className="flex items-center justify-between text-[10px] font-bold tabular">
            <span className="text-amber-300">{hud.nextStationName}</span>
            <span className="text-white font-speed">{fmtTimer(hud.elapsedSec)}</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-white/12 overflow-hidden">
            <div
              className="h-full bg-[#f4c542]"
              style={{ width: `${Math.round(hud.progressRatio * 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Bottom Controls: Steering physically Left, Horn + Pedals physically Right */}
      <div className="flex items-end justify-between w-full gap-2 pb-0.5" dir="ltr">
        {/* LEFT: Steering Scheme Control */}
        <div className="pointer-events-auto">{renderSteeringControl()}</div>

        {/* RIGHT: Horn + Pedals (swappable via settings.swapPedals) */}
        <div className="pointer-events-auto flex items-end gap-2.5">
          <button
            type="button"
            aria-label="بوري"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onHonk();
            }}
            className="ctrl-touch w-11 h-11 rounded-full bg-[#12151f]/80 active:bg-amber-400 active:text-slate-950 border border-amber-300/40 text-amber-300 flex items-center justify-center shadow-lg mb-2"
          >
            <Megaphone className="w-5 h-5" />
          </button>

          {settings.swapPedals ? (
            <>
              {gasButton}
              {brakeButton}
            </>
          ) : (
            <>
              {brakeButton}
              {gasButton}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
