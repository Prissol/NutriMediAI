import { useState } from 'react'
import { Field, PageShell, StatusBanner, TextInput } from '../components/PageShell'
import { useNutri } from '../store/NutriStore'

export function AccountScreen({ onBack }: { onBack: () => void }) {
  const { state, setDisplayName, resetAll } = useNutri()
  const [name, setName] = useState(state.displayName)
  const [confirm, setConfirm] = useState(false)
  const [saved, setSaved] = useState(false)

  const saveName = () => {
    const next = name.trim() || 'Friend'
    setName(next)
    setDisplayName(next)
    setSaved(true)
  }

  return (
    <PageShell
      title="Account"
      subtitle="Manage the local account label and data stored on this phone."
      onBack={onBack}
    >
      <StatusBanner
        tone="info"
        title="Local account"
        body="Cloud sign-in is prepared in the project but not required. This screen manages on-device identity only."
      />

      <div className="nm-card space-y-3 p-4">
        <Field label="Display name">
          <TextInput
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setSaved(false)
            }}
          />
        </Field>
        <button type="button" className="nm-btn w-full" onClick={saveName}>
          {saved ? 'Saved' : 'Save name'}
        </button>
      </div>

      {!confirm ? (
        <button type="button" className="w-full py-2 text-sm font-semibold text-red-600" onClick={() => setConfirm(true)}>
          Delete data on this phone
        </button>
      ) : (
        <div className="nm-card space-y-3 p-4">
          <p className="text-sm text-ink">Delete meals, vitals, files, and the pantry week stored here?</p>
          <div className="flex gap-2">
            <button
              type="button"
              className="nm-btn flex-1 bg-ink"
              onClick={() => {
                resetAll()
                onBack()
              }}
            >
              Delete
            </button>
            <button type="button" className="nm-btn flex-1" onClick={() => setConfirm(false)}>
              Keep
            </button>
          </div>
        </div>
      )}
    </PageShell>
  )
}
