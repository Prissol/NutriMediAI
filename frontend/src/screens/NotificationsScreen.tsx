import { toDateKey } from '../lib/dates'
import { MenuGroup, PageShell, SectionLabel, StatusBanner, ToggleRow } from '../components/PageShell'
import { useNutri } from '../store/NutriStore'
import { usePrefs } from '../store/PrefsStore'

function inQuietHours(start: string, end: string) {
  const now = new Date()
  const mins = now.getHours() * 60 + now.getMinutes()
  const toMins = (value: string) => {
    const [h, m] = value.split(':').map(Number)
    return h * 60 + m
  }
  const a = toMins(start)
  const b = toMins(end)
  if (a === b) return false
  if (a < b) return mins >= a && mins < b
  return mins >= a || mins < b
}

export function NotificationsScreen({ onBack }: { onBack: () => void }) {
  const { state, setReminders } = useNutri()
  const { prefs, setNotificationsMaster } = usePrefs()
  const r = state.reminders
  const today = toDateKey()
  const quiet = inQuietHours(r.quietStart, r.quietEnd)
  const master = prefs.notificationsMaster

  const ping = async () => {
    if (!master || quiet) return
    if (!('Notification' in window)) return
    const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
    if (perm === 'granted') new Notification('NutriMed', { body: 'Reminder check' })
  }

  return (
    <PageShell
      title="Notifications"
      subtitle="Reminder preferences stay on this phone. Scheduled background alerts need browser permission."
      onBack={onBack}
      backLabel="More"
    >
      <MenuGroup>
        <ToggleRow
          label="Enable notifications"
          description="Master switch for reminder alerts."
          on={master}
          onChange={setNotificationsMaster}
        />
      </MenuGroup>

      {!master && (
        <StatusBanner tone="warn" title="Alerts paused" body="Turn on the master switch to request browser notifications." />
      )}
      {quiet && master && <StatusBanner tone="info" title="Quiet hours are on" body="Test alerts are blocked until quiet hours end." />}

      <SectionLabel>Reminder types</SectionLabel>
      <MenuGroup>
        <ToggleRow label="Usual meal time" on={r.meal} onChange={(meal) => setReminders({ meal })} disabled={!master} />
        {r.meal && master && (
          <div className="px-3.5 pb-3">
            <input
              type="time"
              className="w-full rounded-2xl bg-mist px-3 py-2.5 outline-none"
              value={r.mealTime}
              onChange={(e) => setReminders({ mealTime: e.target.value })}
            />
          </div>
        )}
        <ToggleRow label="Water" on={r.water} onChange={(water) => setReminders({ water })} disabled={!master} />
        {r.water && master && (
          <div className="px-3.5 pb-3">
            <input
              type="time"
              className="w-full rounded-2xl bg-mist px-3 py-2.5 outline-none"
              value={r.waterTime}
              onChange={(e) => setReminders({ waterTime: e.target.value })}
            />
          </div>
        )}
        <ToggleRow label="Medication" on={r.medication} onChange={(medication) => setReminders({ medication })} disabled={!master} />
        <ToggleRow label="Appointment" on={r.appointment} onChange={(appointment) => setReminders({ appointment })} disabled={!master} />
        <ToggleRow label="Bottle-photo day" on={r.bottle} onChange={(bottle) => setReminders({ bottle })} disabled={!master} />
      </MenuGroup>

      <SectionLabel>Quiet hours</SectionLabel>
      <div className="nm-card grid grid-cols-2 gap-2 p-4">
        <label className="text-xs text-mute">
          Quiet from
          <input
            type="time"
            className="mt-1 w-full rounded-2xl bg-mist px-3 py-2.5 text-ink outline-none"
            value={r.quietStart}
            onChange={(e) => setReminders({ quietStart: e.target.value })}
          />
        </label>
        <label className="text-xs text-mute">
          Quiet until
          <input
            type="time"
            className="mt-1 w-full rounded-2xl bg-mist px-3 py-2.5 text-ink outline-none"
            value={r.quietEnd}
            onChange={(e) => setReminders({ quietEnd: e.target.value })}
          />
        </label>
      </div>

      <div className="nm-card p-4">
        <p className="text-sm font-semibold text-ink">Coming up</p>
        <ul className="mt-2 space-y-1 text-sm text-mute">
          {r.meal && <li>Meal at {r.mealTime}</li>}
          {r.water && <li>Water at {r.waterTime}</li>}
          {r.medication &&
            state.medications
              .filter((m) => m.notify && !m.takenDates.includes(today))
              .map((m) => <li key={m.id}>{m.name} at {m.time}</li>)}
          {r.appointment &&
            state.appointments
              .filter((a) => a.remind && a.dateKey >= today)
              .map((a) => (
                <li key={a.id}>
                  {a.who} · {a.dateKey} {a.time}
                </li>
              ))}
          {r.bottle && <li>Bottle photo on Sunday</li>}
          {!r.meal && !r.water && !r.medication && !r.appointment && !r.bottle && <li>No reminders enabled</li>}
        </ul>
      </div>

      <button type="button" className="nm-btn w-full" disabled={!master || quiet} onClick={ping}>
        Send a test notification
      </button>
    </PageShell>
  )
}
