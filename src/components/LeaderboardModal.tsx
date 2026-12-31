import { Trophy, X } from 'lucide-react';
import { getRouteDef } from '../data/routes';
import type { LeaderboardEntry } from '../game/types';

interface LeaderboardModalProps {
  entries: LeaderboardEntry[];
  onClose: () => void;
}

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function LeaderboardModal({ entries, onClose }: LeaderboardModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/68">
      <div className="w-full max-w-md rounded-2xl bg-[#141824] border border-amber-300/35 p-5 space-y-4 shadow-2xl max-h-[85dvh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-amber-300 flex items-center gap-2">
            <Trophy className="w-5 h-5" />
            <span>الترتيب وأفضل الأوقات</span>
          </h2>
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
          {entries.slice(0, 8).map((e, i) => (
            <div
              key={`${e.playerName}-${i}`}
              className="flex items-center justify-between gap-2 rounded-xl bg-white/5 border border-white/10 p-3 text-xs"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-6 h-6 rounded-lg bg-amber-400/20 text-amber-300 font-extrabold flex items-center justify-center shrink-0 tabular">
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <div className="font-extrabold text-white truncate">{e.playerName}</div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {getRouteDef(e.routeId).name} · {e.vehicleName}
                  </div>
                </div>
              </div>
              <div className="text-left shrink-0 tabular">
                <div className="font-extrabold text-amber-300">{fmtTime(e.timeSec)}</div>
                <div className="text-[10px] text-slate-400">ضرر {e.damagePct}%</div>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-white/10 text-white font-bold text-sm"
        >
          إغلاق
        </button>
      </div>
    </div>
  );
}
