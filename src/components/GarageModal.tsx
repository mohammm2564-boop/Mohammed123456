import { ArrowRight, Check, ZoomIn, ZoomOut } from 'lucide-react';
import { LOADOUTS, VEHICLE_COLORS, VEHICLES, getVehicleDef } from '../data/vehicles';
import type { GameSettings, VehicleId, VehicleLoadout } from '../game/types';

interface GarageModalProps {
  settings: GameSettings;
  onChangeDraft: (patch: Partial<GameSettings>) => void;
  onSaveAndClose: () => void;
  onZoom: (delta: number) => void;
}

export function GarageModal({ settings, onChangeDraft, onSaveAndClose, onZoom }: GarageModalProps) {
  const veh = getVehicleDef(settings.selectedVehicle);

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between p-3.5 sm:p-5">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onSaveAndClose}
          className="pointer-events-auto rounded-xl bg-[#12151f]/85 border border-white/15 px-3.5 py-2 text-sm font-bold text-white flex items-center gap-1.5"
        >
          <ArrowRight className="w-4 h-4" />
          <span>رجوع</span>
        </button>

        <div className="text-center">
          <h2 className="text-lg sm:text-xl font-extrabold text-amber-300">الكراج — {veh.name}</h2>
          <p className="text-[11px] text-slate-300">اسحب على المركبة للتدوير 360°</p>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            aria-label="تكبير"
            onClick={() => onZoom(-1.2)}
            className="w-9 h-9 rounded-xl bg-[#12151f]/85 border border-white/15 text-white flex items-center justify-center"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="تصغير"
            onClick={() => onZoom(1.2)}
            className="w-9 h-9 rounded-xl bg-[#12151f]/85 border border-white/15 text-white flex items-center justify-center"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom Dock + Side Compact List (leaves 3D turntable completely open!) */}
      <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-3 items-end">
        {/* Customization Panel */}
        <div className="pointer-events-auto rounded-2xl bg-[#12151f]/88 border border-amber-300/30 p-3.5 space-y-3 shadow-2xl">
          {/* Stat Bars */}
          <div className="space-y-1.5 text-xs">
            {[
              { label: 'السرعة', val: veh.speedRating, cls: 'bg-amber-400' },
              { label: 'الفرامل', val: veh.brakeRating, cls: 'bg-emerald-400' },
              { label: 'التحكم', val: veh.handlingRating, cls: 'bg-sky-400' },
            ].map((s) => (
              <div key={s.label} className="flex items-center gap-2">
                <span className="w-12 font-bold text-slate-300">{s.label}</span>
                <div className="flex-1 h-2 rounded-full bg-white/12 overflow-hidden">
                  <div className={`h-full ${s.cls} transition-all duration-300`} style={{ width: `${s.val}%` }} />
                </div>
                <span className="w-7 text-left font-bold text-white tabular">{s.val}</span>
              </div>
            ))}
          </div>

          {/* Colors */}
          <div>
            <div className="text-[11px] font-bold text-slate-400 mb-1.5">لون الهيكل</div>
            <div className="flex items-center gap-2 flex-wrap">
              {VEHICLE_COLORS.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  aria-label={c.name}
                  onClick={() => onChangeDraft({ selectedColorIdx: idx })}
                  style={{ backgroundColor: c.css }}
                  className={`w-7 h-7 rounded-full border-2 transition-transform ${
                    settings.selectedColorIdx === idx ? 'scale-115 border-amber-300' : 'border-white/30'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Loadout Modes (رالي، فارغ، رحلات) */}
          <div>
            <div className="text-[11px] font-bold text-slate-400 mb-1.5">وضع التجهيز</div>
            <div className="grid grid-cols-3 gap-1.5">
              {LOADOUTS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => onChangeDraft({ selectedLoadout: l.id as VehicleLoadout })}
                  className={`py-1.5 px-2 rounded-lg text-xs font-bold border ${
                    settings.selectedLoadout === l.id
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-white/5 text-slate-200 border-white/10'
                  }`}
                >
                  {l.name}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onSaveAndClose}
            className="w-full py-2.5 px-4 rounded-xl bg-[#f4c542] text-[#171209] font-extrabold text-sm flex items-center justify-center gap-1.5"
          >
            <Check className="w-4 h-4" />
            حفظ واختيار
          </button>
        </div>

        {/* Horizontal Vehicle Selector Bar */}
        <div className="pointer-events-auto flex items-stretch gap-2 overflow-x-auto pb-1">
          {VEHICLES.map((v) => {
            const active = settings.selectedVehicle === v.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => onChangeDraft({ selectedVehicle: v.id as VehicleId })}
                className={`shrink-0 min-w-[126px] rounded-xl p-2.5 text-right border transition-colors ${
                  active
                    ? 'bg-amber-400/20 border-amber-300 text-amber-200'
                    : 'bg-[#12151f]/86 border-white/15 text-slate-200 hover:bg-white/10'
                }`}
              >
                <div className="text-sm font-extrabold whitespace-nowrap">{v.name}</div>
                <div className="text-[10px] opacity-80 mt-0.5 line-clamp-1">{v.tagline}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
