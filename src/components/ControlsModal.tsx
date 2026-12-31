import { ArrowLeftRight, X } from 'lucide-react';
import type { ControlScheme, GameSettings } from '../game/types';

interface ControlsModalProps {
  settings: GameSettings;
  onUpdate: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
}

const SCHEMES: Array<{ id: ControlScheme; name: string; desc: string }> = [
  { id: 'arrows', name: 'أسهم', desc: 'أزرار دائرية لليسار واليمين' },
  { id: 'tilt', name: 'إمالة الجوال', desc: 'التوجيه بمستشعر ميلان الجهاز' },
  { id: 'joystick', name: 'عصا التحكم', desc: 'عصا توجيه انسيابية بالإبهام' },
  { id: 'thumbArc', name: 'قوس الإبهام', desc: 'شريط قوس منزلق للتوجيه الدقيق' },
  { id: 'wheel', name: 'دركسون', desc: 'مقود سيارة تفاعلي قابل للتدوير' },
];

export function ControlsModal({ settings, onUpdate, onClose }: ControlsModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/68">
      <div className="w-full max-w-md rounded-2xl bg-[#141824] border border-amber-300/35 p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-amber-300">طريقة التحكم</h2>
          <button
            type="button"
            aria-label="إغلاق"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/8 text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2">
          {SCHEMES.map((sc) => {
            const active = settings.controlScheme === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => onUpdate({ controlScheme: sc.id })}
                className={`w-full text-right rounded-xl p-3 border flex items-center justify-between ${
                  active ? 'bg-amber-400/20 border-amber-300' : 'bg-white/5 border-white/10 hover:bg-white/10'
                }`}
              >
                <div>
                  <div className={`text-sm font-extrabold ${active ? 'text-amber-300' : 'text-white'}`}>{sc.name}</div>
                  <div className="text-[11px] text-slate-400">{sc.desc}</div>
                </div>
                {active && <span className="text-xs font-extrabold text-amber-300">مختار</span>}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onUpdate({ swapPedals: !settings.swapPedals })}
          className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-sm font-bold flex items-center justify-center gap-2"
        >
          <ArrowLeftRight className="w-4 h-4 text-amber-300" />
          <span>بدّل الدوّاسات ({settings.swapPedals ? 'مبدّلة' : 'افتراضية'})</span>
        </button>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-[#f4c542] text-[#171209] font-extrabold text-sm"
        >
          حفظ وإغلاق
        </button>
      </div>
    </div>
  );
}
