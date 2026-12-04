import { useMemo, useState } from 'react'
import { Screen } from '../components/Screen'
import type { PantryFat } from '../lib/types'
import { useNutri } from '../store/NutriStore'

const aisleStyle: Record<string, { tint: string; accent: string }> = {
  Produce: { tint: '#ECFDF5', accent: '#059669' },
  Protein: { tint: '#FEF2F2', accent: '#DC2626' },
  Dairy: { tint: '#EFF6FF', accent: '#2563EB' },
  Grains: { tint: '#FFFBEB', accent: '#D97706' },
  Pantry: { tint: '#F5F3FF', accent: '#7C3AED' },
  Frozen: { tint: '#ECFEFF', accent: '#0891B2' },
  Other: { tint: '#F4F0FA', accent: '#6B6280' },
}

export function GroceryScreen({ onBack }: { onBack: () => void }) {
  const { state, toggleGrocery, addGrocery, removeGrocery } = useNutri()
  const [name, setName] = useState('')
  const [aisle, setAisle] = useState('Produce')
  const [fat, setFat] = useState<'' | PantryFat>('')

  const aisles = [...new Set(state.grocery.map((item) => item.aisle))]
  const stats = useMemo(() => {
    const total = state.grocery.length
    const done = state.grocery.filter((g) => g.checked).length
    return { total, done, left: total - done, pct: total ? Math.round((done / total) * 100) : 0 }
  }, [state.grocery])

  const add = () => {
    const trimmed = name.trim()
    if (!trimmed) return
    addGrocery({
      name: trimmed,
      aisle,
      pantryFat: fat || undefined,
      ml: fat === 'oil' ? 250 : fat === 'ghee' ? 200 : fat === 'butter' ? 100 : undefined,
    })
    setName('')
    setFat('')
  }

  return (
    <Screen rail="wide">
      <button type="button" onClick={onBack} className="nm-btn-ghost -ml-2 mb-2 self-start">
        ‹ Back
      </button>

      <header className="mb-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-lavender">Shopping</p>
        <h1 className="mt-1 text-[28px] font-semibold leading-tight text-ink">Grocery list</h1>
        <p className="mt-1 text-sm text-mute">From your meal plan, grouped by aisle.</p>
      </header>

      <div className="mb-4 overflow-hidden rounded-[24px] bg-ink text-white shadow-card">
        <div className="bg-gradient-to-br from-[#4c2a6a] to-ink px-4 py-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/65">Progress</p>
              <p className="mt-1 text-[32px] font-bold leading-none tabular-nums">
                {stats.done}
                <span className="text-base font-medium text-white/70"> / {stats.total}</span>
              </p>
              <p className="mt-1 text-[12px] text-white/70">{stats.left} items left</p>
            </div>
            <div className="text-right">
              <p className="text-[28px] font-bold tabular-nums">{stats.pct}%</p>
              <p className="text-[11px] text-white/65">checked</p>
            </div>
          </div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-white transition-all duration-motion ease-out" style={{ width: `${stats.pct}%` }} />
          </div>
        </div>
      </div>

      {state.grocery.length === 0 ? (
        <div className="rounded-[24px] bg-white p-6 text-center shadow-card">
          <p className="text-sm font-semibold text-ink">List is empty</p>
          <p className="mt-1 text-[13px] leading-relaxed text-mute">Build a meal plan first, or add an item below.</p>
        </div>
      ) : (
        aisles.map((group) => {
          const style = aisleStyle[group] || aisleStyle.Other
          const items = state.grocery.filter((item) => item.aisle === group)
          const done = items.filter((i) => i.checked).length
          return (
            <section key={group} className="mb-4">
              <div className="mb-2 flex items-center justify-between px-0.5">
                <div className="flex items-center gap-2">
                  <span className="rounded-full px-2.5 py-1 text-[11px] font-semibold" style={{ background: style.tint, color: style.accent }}>
                    {group}
                  </span>
                  <span className="text-[11px] tabular-nums text-mute">
                    {done}/{items.length}
                  </span>
                </div>
              </div>
              <ul className="overflow-hidden rounded-[22px] bg-white shadow-card divide-y divide-ink/[0.05]">
                {items.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 px-3.5 py-3">
                    <button
                      type="button"
                      onClick={() => toggleGrocery(item.id)}
                      className={`flex h-7 w-7 items-center justify-center rounded-full border transition-transform duration-motion ease-out ${
                        item.checked ? 'scale-in border-lavender bg-lavender text-white' : 'border-mute/35'
                      }`}
                      aria-label={item.checked ? 'Uncheck' : 'Check'}
                    >
                      {item.checked ? '✓' : ''}
                    </button>
                    <span className={`min-w-0 flex-1 text-sm font-medium ${item.checked ? 'text-mute line-through' : 'text-ink'}`}>
                      {item.name}
                    </span>
                    <button type="button" onClick={() => removeGrocery(item.id)} className="text-[11px] font-semibold text-mute">
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )
        })
      )}

      <div className="mt-2 rounded-[24px] bg-white p-4 shadow-card">
        <p className="text-sm font-semibold text-ink">Add item</p>
        <input
          className="mt-2 w-full rounded-2xl bg-mist px-3 py-2.5 outline-none"
          placeholder="Item name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="mt-2 grid grid-cols-2 gap-2">
          <select className="rounded-2xl bg-mist px-3 py-2.5 outline-none" value={aisle} onChange={(e) => setAisle(e.target.value)}>
            {['Produce', 'Protein', 'Dairy', 'Grains', 'Pantry', 'Frozen', 'Other'].map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
          <select className="rounded-2xl bg-mist px-3 py-2.5 outline-none" value={fat} onChange={(e) => setFat(e.target.value as '' | PantryFat)}>
            <option value="">Not a fat</option>
            <option value="oil">Oil</option>
            <option value="ghee">Ghee</option>
            <option value="butter">Butter</option>
          </select>
        </div>
        <button type="button" className="nm-btn mt-3 w-full" onClick={add}>
          Add to list
        </button>
      </div>
    </Screen>
  )
}
