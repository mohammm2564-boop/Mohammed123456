import { Radio, Volume2, VolumeX, X } from 'lucide-react';
import { RADIO_STATIONS } from '../data/radio';
import type { GameSettings, GraphicsQuality } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdate: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
}

const QUALITY_OPTS: Array<{ id: GraphicsQuality; label: string }> = [
  { id: 'perf', label: 'أداء' },
  { id: 'auto', label: 'تلقائي' },
  { id: 'balanced', label: 'متوازن' },
  { id: 'high', label: 'عالٍ' },
];

export function SettingsModal({ settings, onUpdate, onClose }: SettingsModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/68">
      <div className="w-full max-w-md rounded-2xl bg-[#141824] border border-amber-300/35 p-5 space-y-4 shadow-2xl max-h-[90dvh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-amber-300">الإعدادات والراديو</h2>
          <button
            type="button"
            aria-label="إغلاق"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/8 text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Graphics Quality */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-300">جودة الرسوم</div>
          <div className="grid grid-cols-4 gap-1.5 bg-black/35 p-1 rounded-xl">
            {QUALITY_OPTS.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => onUpdate({ quality: q.id })}
                className={`py-2 rounded-lg text-xs font-bold transition-colors ${
                  settings.quality === q.id
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>

        {/* Toggles */}
        <div className="space-y-2">
          {[
            {
              label: 'الفرامل التلقائية',
              sub: 'تهدئة السيارة عند ترك دواسة البنزين في المنحدرات',
              active: settings.autoBrake,
              onToggle: () => onUpdate({ autoBrake: !settings.autoBrake }),
            },
            {
              label: 'الموسيقى والراديو',
              sub: 'تشغيل المحطة أثناء القيادة',
              active: settings.musicEnabled,
              onToggle: () => onUpdate({ musicEnabled: !settings.musicEnabled }),
            },
            {
              label: 'كتم الصوت بالكامل',
              sub: 'كتم المحرك والراديو والتنبيهات',
              active: settings.muted,
              onToggle: () => onUpdate({ muted: !settings.muted }),
            },
          ].map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-3 rounded-xl bg-white/5 border border-white/10 p-3">
              <div>
                <div className="text-sm font-bold text-white flex items-center gap-1.5">
                  {row.label.includes('كتم') && (row.active ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />)}
                  <span>{row.label}</span>
                </div>
                <div className="text-[11px] text-slate-400">{row.sub}</div>
              </div>
              <button
                type="button"
                onClick={row.onToggle}
                className={`min-w-[64px] py-1.5 px-3 rounded-lg text-xs font-extrabold ${
                  row.active ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-300'
                }`}
              >
                {row.active ? 'مفعّل' : 'مغلق'}
              </button>
            </div>
          ))}
        </div>

        {/* Radio Playlist */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
            <Radio className="w-4 h-4" />
            <span>محطات الراديو اليمني</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {RADIO_STATIONS.map((st, idx) => {
              const active = settings.radioIndex === idx;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onUpdate({ radioIndex: idx })}
                  className={`rounded-xl p-2.5 text-right border ${
                    active ? 'bg-amber-400/20 border-amber-300 text-amber-200' : 'bg-white/5 border-white/10 text-slate-200'
                  }`}
                >
                  <div className="text-xs font-extrabold">{st.name}</div>
                  <div className="text-[10px] opacity-80">{st.freq} · {st.subtitle}</div>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-[#f4c542] text-[#171209] font-extrabold text-sm"
        >
          حفظ الإعدادات
        </button>
      </div>
    </div>
  );
}
