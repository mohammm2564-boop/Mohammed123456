import { X } from 'lucide-react';
import { ROUTES } from '../data/routes';
import type { RouteId } from '../game/types';

interface RouteMapModalProps {
  selectedRoute: RouteId;
  onSelect: (id: RouteId) => void;
  onClose: () => void;
}

export function RouteMapModal({ selectedRoute, onSelect, onClose }: RouteMapModalProps) {
  const activeRoute = ROUTES.find((r) => r.id === selectedRoute) || ROUTES[0];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/68">
      <div className="w-full max-w-2xl rounded-2xl bg-[#141824] border border-amber-300/35 p-4 sm:p-5 space-y-4 shadow-2xl max-h-[90dvh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-amber-300">اختر الطريق</h2>
            <p className="text-xs text-slate-400">خريطة تفاعلية لمسارات العقبات والطرق الجبلية في اليمن</p>
          </div>
          <button
            type="button"
            aria-label="إغلاق"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/8 text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
          {/* Interactive Stylized Map of Yemen */}
          <div className="relative aspect-[4/3] rounded-2xl bg-[#0d111a] border border-white/10 overflow-hidden p-3">
            <svg viewBox="0 0 100 90" className="w-full h-full">
              {/* Stylized silhouette outline of Yemen */}
              <path
                d="M16 26 L30 22 L46 20 L68 18 L86 24 L92 38 L78 52 L60 66 L40 76 L26 78 L19 64 L17 44 Z"
                fill="#222a3a"
                stroke="#f4c542"
                strokeWidth="1.2"
                strokeOpacity="0.6"
              />
              {/* Sea lines subtle */}
              <text x="14" y="84" fill="#38bdf8" fontSize="4.2" opacity="0.7">البحر الأحمر</text>
              <text x="58" y="82" fill="#38bdf8" fontSize="4.2" opacity="0.7">خليج عدن</text>
              {/* Connecting highland line */}
              <polyline
                points="39,42 54,62 33,70"
                fill="none"
                stroke="rgba(244,197,66,0.35)"
                strokeDasharray="2 2"
                strokeWidth="0.9"
              />
            </svg>

            {/* Interactive Route Pins */}
            {ROUTES.map((rt) => {
              const active = rt.id === selectedRoute;
              return (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => onSelect(rt.id)}
                  style={{ left: `${rt.mapX}%`, top: `${rt.mapY}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 transition-transform ${
                    active ? 'scale-115 z-10' : 'opacity-85 hover:scale-105'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full border-2 ${
                      active ? 'bg-amber-400 border-white shadow-[0_0_14px_rgba(244,197,66,0.9)]' : 'bg-rose-500 border-white/80'
                    }`}
                  />
                  <span className={`text-[10px] font-extrabold whitespace-nowrap px-1.5 py-0.5 rounded bg-black/80 ${active ? 'text-amber-300' : 'text-white'}`}>
                    {rt.name}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Route Details & List */}
          <div className="space-y-2.5">
            {ROUTES.map((rt) => {
              const active = rt.id === selectedRoute;
              return (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => onSelect(rt.id)}
                  className={`w-full text-right rounded-xl p-3 border transition-colors ${
                    active
                      ? 'bg-amber-400/18 border-amber-300'
                      : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-white">{rt.name}</span>
                    <span className="text-[11px] font-bold text-amber-300">{rt.difficulty}</span>
                  </div>
                  <div className="text-[11px] text-slate-300 mt-1 flex items-center gap-3 tabular">
                    <span>المسافة: {rt.distanceKm} كم</span>
                    <span>اللفات: {rt.laps}</span>
                    <span>الهبوط: {rt.elevationDropM}م</span>
                  </div>
                </button>
              );
            })}
            <p className="text-xs text-slate-300 leading-relaxed px-1">{activeRoute.description}</p>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 px-4 rounded-xl bg-[#f4c542] text-[#171209] font-extrabold text-sm"
            >
              اعتماد الطريق
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
