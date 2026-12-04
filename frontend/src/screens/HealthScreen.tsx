import { useState } from 'react'
import { Screen } from '../components/Screen'
import { formatTime, toDateKey } from '../lib/dates'
import { CLINICIAN_LINE, vitalLabel, vitalOutOfRange } from '../lib/health'
import { photos } from '../lib/photos'
import type { SugarTiming, VitalEntry } from '../lib/types'
import { useNutri } from '../store/NutriStore'

type View = 'hub' | 'bp' | 'sugar' | 'heart' | 'sleep' | 'meds' | 'appts' | 'files' | 'import'

const titles: Record<Exclude<View, 'hub'>, string> = {
  bp: 'Blood pressure',
  sugar: 'Blood sugar',
  heart: 'Heart rate',
  sleep: 'Sleep',
  meds: 'Medication',
  appts: 'Appointments',
  files: 'Medical records',
  import: 'Health store',
}

export function HealthScreen() {
  const [view, setView] = useState<View>('hub')
  if (view === 'hub') return <Hub onOpen={setView} />
  return (
    <Screen rail="wide">
      <button type="button" onClick={() => setView('hub')} className="nm-btn-ghost -ml-2 mb-2">
        ← Health
      </button>
      <h1 className="nm-title">{titles[view]}</h1>
      {view === 'bp' && <VitalForm kind="bp" />}
      {view === 'sugar' && <VitalForm kind="sugar" />}
      {view === 'heart' && <VitalForm kind="heart" />}
      {view === 'sleep' && <VitalForm kind="sleep" />}
      {view === 'meds' && <Meds />}
      {view === 'appts' && <Appts />}
      {view === 'files' && <Files />}
      {view === 'import' && <ImportPanel />}
    </Screen>
  )
}

function Hub({ onOpen }: { onOpen: (view: View) => void }) {
  const { state } = useNutri()
  const latest = (kind: VitalEntry['kind']) => state.vitals.find((v) => v.kind === kind)
  const items: { view: View; title: string; hint: string }[] = [
    { view: 'bp', title: 'Blood pressure', hint: latest('bp') ? vitalLabel(latest('bp')!) : 'No record yet' },
    { view: 'sugar', title: 'Blood sugar', hint: latest('sugar') ? `${vitalLabel(latest('sugar')!)} · ${latest('sugar')!.sugarTiming || ''}` : 'Add timing with the value' },
    { view: 'heart', title: 'Heart rate', hint: latest('heart') ? vitalLabel(latest('heart')!) : 'Manual, or import when connected' },
    { view: 'sleep', title: 'Sleep', hint: latest('sleep') ? vitalLabel(latest('sleep')!) : 'Hours last night' },
    { view: 'meds', title: 'Medication', hint: `${state.medications.length} saved` },
    { view: 'appts', title: 'Appointments', hint: `${state.appointments.length} saved` },
    { view: 'files', title: 'Medical records', hint: 'Stored only. Not a diagnosis.' },
    { view: 'import', title: 'Health store', hint: state.healthStore.connected ? 'Connected' : 'Apple Health or Health Connect' },
  ]
  return (
    <Screen rail="hub">
      <img src={photos.health} alt="" className="h-32 w-full rounded-card object-cover fold:h-40" />
      <h1 className="nm-title mt-4">Health</h1>
      <p className="mt-1 max-w-2xl text-sm text-mute">Records and reminders. Not a diagnosis.</p>
      <ul className="mt-4 grid grid-cols-1 gap-2.5 fold:grid-cols-2">
        {items.map((item) => (
          <li key={item.view}>
            <button type="button" onClick={() => onOpen(item.view)} className="nm-card w-full p-4 text-left">
              <p className="font-semibold text-ink">{item.title}</p>
              <p className="mt-0.5 text-xs text-mute">{item.hint}</p>
            </button>
          </li>
        ))}
      </ul>
    </Screen>
  )
}

function Trend({ values }: { values: number[] }) {
  const max = Math.max(1, ...values)
  return (
    <div className="flex items-end gap-1 h-12 mt-3">
      {values.slice(0, 8).reverse().map((n, i) => (
        <span key={i} className="flex-1 rounded-full bg-lavender/80" style={{ height: `${Math.max(8, (n / max) * 100)}%` }} />
      ))}
    </div>
  )
}

function VitalForm({ kind }: { kind: VitalEntry['kind'] }) {
  const { state, addVital, deleteVital } = useNutri()
  const list = state.vitals.filter((v) => v.kind === kind)
  const [sys, setSys] = useState('')
  const [dia, setDia] = useState('')
  const [sugar, setSugar] = useState('')
  const [timing, setTiming] = useState<SugarTiming>('fasting')
  const [bpm, setBpm] = useState('')
  const [sleep, setSleep] = useState('')

  const save = () => {
    const entry: Omit<VitalEntry, 'id'> = {
      kind,
      dateKey: toDateKey(),
      time: formatTime(),
      source: 'manual',
    }
    if (kind === 'bp') {
      entry.systolic = Number(sys)
      entry.diastolic = Number(dia)
    }
    if (kind === 'sugar') {
      entry.sugar = Number(sugar)
      entry.sugarTiming = timing
    }
    if (kind === 'heart') entry.bpm = Number(bpm)
    if (kind === 'sleep') entry.sleepHours = Number(sleep)
    addVital(entry)
  }

  const trend =
    kind === 'bp'
      ? list.map((v) => v.systolic || 0)
      : kind === 'sugar'
        ? list.map((v) => v.sugar || 0)
        : kind === 'heart'
          ? list.map((v) => v.bpm || 0)
          : list.map((v) => v.sleepHours || 0)

  return (
    <div>
      <p className="text-sm text-mute mt-1">Latest, then the list. The bars are the recent values only.</p>
      {list[0] && (
        <div className="nm-card p-4 mt-4">
          <p className="nm-label">Latest</p>
          <p className="text-2xl font-bold text-ink mt-1">{vitalLabel(list[0])}</p>
          <p className="text-xs text-mute mt-1">{list[0].dateKey} · {list[0].time} · {list[0].source === 'health-store' ? 'Health store' : 'Manual'}</p>
          {vitalOutOfRange(list[0]) && <p className="text-xs text-ink mt-3 leading-relaxed">{CLINICIAN_LINE}</p>}
          {trend.length > 1 && <Trend values={trend} />}
        </div>
      )}
      <div className="nm-card p-4 mt-3 space-y-2">
        {kind === 'bp' && (
          <div className="grid grid-cols-2 gap-2">
            <input className="rounded-2xl bg-mist px-3 py-2.5 outline-none" placeholder="Systolic" value={sys} onChange={(e) => setSys(e.target.value)} />
            <input className="rounded-2xl bg-mist px-3 py-2.5 outline-none" placeholder="Diastolic" value={dia} onChange={(e) => setDia(e.target.value)} />
          </div>
        )}
        {kind === 'sugar' && (
          <>
            <input className="w-full rounded-2xl bg-mist px-3 py-2.5 outline-none" placeholder="mg/dL" value={sugar} onChange={(e) => setSugar(e.target.value)} />
            <select className="w-full rounded-2xl bg-mist px-3 py-2.5 outline-none" value={timing} onChange={(e) => setTiming(e.target.value as SugarTiming)}>
              <option value="fasting">Fasting</option>
              <option value="before-meal">Before meal</option>
              <option value="after-meal">After meal</option>
              <option value="bedtime">Bedtime</option>
            </select>
          </>
        )}
        {kind === 'heart' && <input className="w-full rounded-2xl bg-mist px-3 py-2.5 outline-none" placeholder="bpm" value={bpm} onChange={(e) => setBpm(e.target.value)} />}
        {kind === 'sleep' && <input className="w-full rounded-2xl bg-mist px-3 py-2.5 outline-none" placeholder="Hours" value={sleep} onChange={(e) => setSleep(e.target.value)} />}
        <button type="button" className="nm-btn w-full" onClick={save}>Save record</button>
      </div>
      <ul className="mt-3 space-y-2">
        {list.map((v) => (
          <li key={v.id} className="nm-card px-3 py-2.5 flex items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-ink">{vitalLabel(v)}{v.sugarTiming ? ` · ${v.sugarTiming}` : ''}</p>
              <p className="text-[11px] text-mute">{v.dateKey} · {v.time}</p>
            </div>
            <button type="button" className="text-xs text-mute" onClick={() => deleteVital(v.id)}>Remove</button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Meds() {
  const { state, addMedication, markMedication, deleteMedication } = useNutri()
  const today = toDateKey()
  const [name, setName] = useState('')
  const [dose, setDose] = useState('')
  const [time, setTime] = useState('08:00')
  const [repeat, setRepeat] = useState<'daily' | 'weekdays' | 'once'>('daily')
  const [notify, setNotify] = useState(true)

  return (
    <div>
      <p className="text-sm text-mute mt-1">Name, dose, time, and repeat. A notification is local to this phone.</p>
      <div className="nm-card p-4 mt-4 space-y-2">
        <input className="w-full rounded-2xl bg-mist px-3 py-2.5 outline-none" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="w-full rounded-2xl bg-mist px-3 py-2.5 outline-none" placeholder="Dose" value={dose} onChange={(e) => setDose(e.target.value)} />
        <input type="time" className="w-full rounded-2xl bg-mist px-3 py-2.5 outline-none" value={time} onChange={(e) => setTime(e.target.value)} />
        <select className="w-full rounded-2xl bg-mist px-3 py-2.5 outline-none" value={repeat} onChange={(e) => setRepeat(e.target.value as typeof repeat)}>
          <option value="daily">Every day</option>
          <option value="weekdays">Weekdays</option>
          <option value="once">Once</option>
        </select>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
          Local notification
        </label>
        <button
          type="button"
          className="nm-btn w-full"
          onClick={() => {
            if (!name.trim()) return
            addMedication({ name: name.trim(), dose, time, repeat, notify })
            setName('')
            setDose('')
          }}
        >
          Add medication
        </button>
      </div>
      <ul className="mt-3 space-y-2">
        {state.medications.map((m) => {
          const taken = m.takenDates.includes(today)
          const skipped = m.skippedDates.includes(today)
          return (
            <li key={m.id} className="nm-card p-3">
              <div className="flex justify-between gap-2">
                <div>
                  <p className="font-semibold text-ink">{m.name}</p>
                  <p className="text-xs text-mute">{m.dose} · {m.time} · {m.repeat}</p>
                </div>
                <button type="button" className="text-xs text-mute" onClick={() => deleteMedication(m.id)}>Remove</button>
              </div>
              <div className="flex gap-2 mt-3">
                <button type="button" onClick={() => markMedication(m.id, today, 'taken')} className={`flex-1 py-2 rounded-2xl text-sm font-semibold ${taken ? 'bg-lavender text-white scale-in' : 'bg-mist text-ink'}`}>Taken</button>
                <button type="button" onClick={() => markMedication(m.id, today, 'skipped')} className={`flex-1 py-2 rounded-2xl text-sm font-semibold ${skipped ? 'bg-ink text-white' : 'bg-mist text-ink'}`}>Skipped</button>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function Appts() {
  const { state, addAppointment, deleteAppointment } = useNutri()
  const [who, setWho] = useState('')
  const [role, setRole] = useState<'doctor' | 'dietitian'>('doctor')
  const [place, setPlace] = useState('')
  const [dateKey, setDate] = useState(toDateKey())
  const [time, setTime] = useState('10:00')
  const [remind, setRemind] = useState(true)
  return (
    <div>
      <div className="nm-card p-4 mt-4 space-y-2">
        <input className="w-full rounded-2xl bg-mist px-3 py-2.5 outline-none" placeholder="Name" value={who} onChange={(e) => setWho(e.target.value)} />
        <select className="w-full rounded-2xl bg-mist px-3 py-2.5 outline-none" value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
          <option value="doctor">Doctor</option>
          <option value="dietitian">Dietitian</option>
        </select>
        <input className="w-full rounded-2xl bg-mist px-3 py-2.5 outline-none" placeholder="Place" value={place} onChange={(e) => setPlace(e.target.value)} />
        <div className="grid grid-cols-2 gap-2">
          <input type="date" className="rounded-2xl bg-mist px-3 py-2.5 outline-none" value={dateKey} onChange={(e) => setDate(e.target.value)} />
          <input type="time" className="rounded-2xl bg-mist px-3 py-2.5 outline-none" value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={remind} onChange={(e) => setRemind(e.target.checked)} />
          Reminder
        </label>
        <button type="button" className="nm-btn w-full" onClick={() => who.trim() && addAppointment({ who: who.trim(), role, place, dateKey, time, remind })}>Save appointment</button>
      </div>
      <ul className="mt-3 space-y-2">
        {state.appointments.map((a) => (
          <li key={a.id} className="nm-card p-3 flex justify-between gap-2">
            <div>
              <p className="font-semibold text-ink">{a.who}</p>
              <p className="text-xs text-mute">{a.role} · {a.place || 'No place'} · {a.dateKey} {a.time}</p>
            </div>
            <button type="button" className="text-xs text-mute" onClick={() => deleteAppointment(a.id)}>Remove</button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Files() {
  const { state, addFile, deleteFile } = useNutri()
  const [title, setTitle] = useState('')
  const [type, setType] = useState('Lab')
  const [dateKey, setDate] = useState(toDateKey())
  const [picked, setPicked] = useState<{ name: string; dataUrl: string } | null>(null)

  return (
    <div>
      <p className="text-sm text-mute mt-1">The file stays on this phone. NutriMed does not diagnose from it.</p>
      <div className="nm-card p-4 mt-4 space-y-2">
        <input className="w-full rounded-2xl bg-mist px-3 py-2.5 outline-none" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input className="w-full rounded-2xl bg-mist px-3 py-2.5 outline-none" placeholder="Type" value={type} onChange={(e) => setType(e.target.value)} />
        <input type="date" className="w-full rounded-2xl bg-mist px-3 py-2.5 outline-none" value={dateKey} onChange={(e) => setDate(e.target.value)} />
        <input
          type="file"
          accept="image/*,.pdf"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (!file) return
            const reader = new FileReader()
            reader.onload = () => setPicked({ name: file.name, dataUrl: String(reader.result) })
            reader.readAsDataURL(file)
          }}
        />
        <button
          type="button"
          className="nm-btn w-full"
          onClick={() => {
            if (!title.trim() || !picked) return
            addFile({ title: title.trim(), dateKey, type, fileName: picked.name, dataUrl: picked.dataUrl })
            setTitle('')
            setPicked(null)
          }}
        >
          Store file
        </button>
      </div>
      <ul className="mt-3 space-y-2">
        {state.files.map((f) => (
          <li key={f.id} className="nm-card p-3">
            <div className="flex justify-between gap-2">
              <div>
                <p className="font-semibold text-ink">{f.title}</p>
                <p className="text-xs text-mute">{f.type} · {f.dateKey} · {f.fileName}</p>
              </div>
              <button type="button" className="text-xs text-mute" onClick={() => deleteFile(f.id)}>Remove</button>
            </div>
            {f.dataUrl.startsWith('data:image') && <img src={f.dataUrl} alt="" className="mt-2 w-full h-28 object-cover rounded-2xl" />}
          </li>
        ))}
      </ul>
    </div>
  )
}

function ImportPanel() {
  const { state, connectHealthStore, importHealth } = useNutri()
  const [steps, setSteps] = useState('')
  const [bpm, setBpm] = useState('')
  const [sleep, setSleep] = useState('')
  const [dateKey, setDate] = useState(toDateKey())
  return (
    <div>
      <p className="text-sm text-mute mt-1 leading-relaxed">
        This browser cannot read Apple Health or Health Connect. Connect marks the store, then you confirm the numbers to import. Nothing is invented.
      </p>
      <div className="flex gap-2 mt-4">
        <button type="button" className={`nm-btn flex-1 ${state.healthStore.kind === 'apple' ? '' : 'bg-ink'}`} onClick={() => connectHealthStore(state.healthStore.kind === 'apple' ? null : 'apple')}>Apple Health</button>
        <button type="button" className={`nm-btn flex-1 ${state.healthStore.kind === 'health-connect' ? '' : 'bg-ink'}`} onClick={() => connectHealthStore(state.healthStore.kind === 'health-connect' ? null : 'health-connect')}>Health Connect</button>
      </div>
      {state.healthStore.connected && (
        <div className="nm-card p-4 mt-4 space-y-2">
          <input type="date" className="w-full rounded-2xl bg-mist px-3 py-2.5 outline-none" value={dateKey} onChange={(e) => setDate(e.target.value)} />
          <input className="w-full rounded-2xl bg-mist px-3 py-2.5 outline-none" placeholder="Steps" value={steps} onChange={(e) => setSteps(e.target.value)} />
          <input className="w-full rounded-2xl bg-mist px-3 py-2.5 outline-none" placeholder="Heart rate bpm" value={bpm} onChange={(e) => setBpm(e.target.value)} />
          <input className="w-full rounded-2xl bg-mist px-3 py-2.5 outline-none" placeholder="Sleep hours" value={sleep} onChange={(e) => setSleep(e.target.value)} />
          <button
            type="button"
            className="nm-btn w-full"
            onClick={() =>
              importHealth({
                dateKey,
                steps: steps ? Number(steps) : undefined,
                bpm: bpm ? Number(bpm) : undefined,
                sleepHours: sleep ? Number(sleep) : undefined,
              })
            }
          >
            Import confirmed numbers
          </button>
        </div>
      )}
    </div>
  )
}
