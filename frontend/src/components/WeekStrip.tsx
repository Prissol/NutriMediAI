import { weekStrip } from '../lib/dates'

export function WeekStrip({
  selectedDate,
  onSelect,
}: {
  selectedDate: string
  onSelect: (key: string) => void
}) {
  const days = weekStrip(selectedDate)

  return (
    <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
      {days.map((d) => {
        const active = d.key === selectedDate
        return (
          <button
            key={d.key}
            type="button"
            onClick={() => onSelect(d.key)}
            className={`flex-shrink-0 w-12 h-[4.25rem] rounded-2xl flex flex-col items-center justify-center gap-1 transition-all duration-motion ease-out ${
              active
                ? 'bg-lavender text-white shadow-raised scale-[1.02]'
                : 'bg-white text-ink shadow-card'
            }`}
          >
            <span className={`text-[10px] font-medium ${active ? 'text-white/80' : 'text-mute'}`}>
              {d.label}
            </span>
            <span className="text-lg font-bold tabular-nums">{d.day}</span>
          </button>
        )
      })}
    </div>
  )
}
