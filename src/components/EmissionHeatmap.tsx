import React from 'react';

interface HeatmapCell {
  date: string;
  total: number;
  level: number;
}

interface EmissionHeatmapProps {
  cells: HeatmapCell[];
  dailyBudget: number;
}

const LEVEL_COLORS: Record<number, string> = {
  0: 'bg-slate-100 border-slate-200/70',
  1: 'bg-emerald-200 border-emerald-300',
  2: 'bg-emerald-500 border-emerald-600',
  3: 'bg-amber-400 border-amber-500',
  4: 'bg-red-500 border-red-600',
};

const LEVEL_LABELS: Record<number, string> = {
  0: 'No entries logged',
  1: 'Low footprint (<= 50% of budget)',
  2: 'Within daily budget',
  3: 'Above daily budget',
  4: 'High emission day (> 140% of budget)',
};

export function EmissionHeatmap({ cells, dailyBudget }: EmissionHeatmapProps) {
  // Organize 84 days into 12 weekly columns of 7 days
  const weeks: HeatmapCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto pb-2">
        <div className="inline-flex gap-1.5 min-w-max">
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-1.5">
              {week.map((cell) => (
                <div
                  key={cell.date}
                  title={`${cell.date}: ${cell.total.toFixed(2)} kg CO₂e · ${LEVEL_LABELS[cell.level] || ''}`}
                  className={`h-5 w-5 sm:h-6 sm:w-6 rounded border transition-transform hover:scale-110 ${
                    LEVEL_COLORS[cell.level] || LEVEL_COLORS[0]
                  }`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
        <span>
          Last 12 weeks compared against your{' '}
          <strong className="font-mono-tabular text-slate-700">{dailyBudget} kg CO₂e/day</strong>{' '}
          budget
        </span>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border bg-slate-100 border-slate-200" />
            <span>None</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border bg-emerald-200 border-emerald-300" />
            <span>Low</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border bg-emerald-500 border-emerald-600" />
            <span>Within</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border bg-amber-400 border-amber-500" />
            <span>Over</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border bg-red-500 border-red-600" />
            <span>High</span>
          </span>
        </div>
      </div>
    </div>
  );
}
