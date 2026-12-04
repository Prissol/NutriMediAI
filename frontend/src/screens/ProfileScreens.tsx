import { useRef, useState } from 'react'
import {
  EmptyState,
  Field,
  MenuGroup,
  MenuRow,
  PageShell,
  StatusBanner,
  TextArea,
  TextInput,
} from '../components/PageShell'
import { useAuth } from '../AuthContext'
import { cloneGalleryBlob, shrinkPhoto } from '../lib/image'
import { photos } from '../lib/photos'
import { useNutri } from '../store/NutriStore'
import { usePrefs } from '../store/PrefsStore'

export function ProfileScreen({
  onBack,
  onEdit,
  onPersonal,
}: {
  onBack: () => void
  onEdit: () => void
  onPersonal: () => void
}) {
  const { user } = useAuth()
  const { state, latestWeight } = useNutri()
  const weightLabel =
    latestWeight == null
      ? 'No weight logged'
      : state.unitWeight === 'lb'
        ? `${Math.round(latestWeight.kg * 2.2046)} lb`
        : `${latestWeight.kg.toFixed(1)} kg`
  const providers = user?.auth_providers?.length ? user.auth_providers.join(' · ') : 'Local only'
  const avatar = user?.profile_picture || photos.avatar

  return (
    <PageShell title="My Profile" subtitle="Account and local nutrition profile." onBack={onBack} backLabel="More">
      <div className="nm-card flex items-center gap-3 p-4">
        <button type="button" onClick={onEdit} className="relative shrink-0 rounded-full active:scale-95 transition-transform" aria-label="Edit profile photo">
          <img src={avatar} alt="" className="h-16 w-16 rounded-full object-cover" />
          <span className="absolute bottom-0 right-0 rounded-full bg-lavender px-1.5 py-0.5 text-[9px] font-semibold text-white">
            Edit
          </span>
        </button>
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold text-ink">{user?.full_name || state.displayName}</p>
          <p className="truncate text-[13px] text-mute">{user?.email || 'Not signed in'}</p>
          <p className="mt-0.5 truncate text-[12px] text-mute">
            {state.heightCm} cm · {weightLabel}
          </p>
        </div>
      </div>

      <MenuGroup>
        <MenuRow title="Signed in with" hint={providers} tint="#EDE9FE" />
        <MenuRow title="Edit profile" hint="Name and photo" tint="#F3E8FF" onClick={onEdit} />
        <MenuRow title="Personal information" hint="Height, conditions, foods to avoid" tint="#E0E7FF" onClick={onPersonal} />
      </MenuGroup>

      <StatusBanner
        tone="info"
        title="Cloud account connected"
        body="Name and email come from your NutriMed account. Meal logs and health notes still stay on this device for now."
      />
    </PageShell>
  )
}

export function PersonalInfoScreen({ onBack }: { onBack: () => void }) {
  const { state, setHeightCm, setProfile, setUnitWeight } = useNutri()
  const [height, setHeight] = useState(String(state.heightCm))
  const [conditions, setConditions] = useState(state.conditions)
  const [avoid, setAvoid] = useState(state.avoidFoods)
  const [family, setFamily] = useState(String(state.familySize))
  const [saved, setSaved] = useState(false)

  const save = () => {
    const cm = Number(height)
    const people = Number(family)
    if (cm >= 100 && cm <= 250) setHeightCm(Math.round(cm))
    setProfile({
      conditions: conditions.trim(),
      avoidFoods: avoid.trim(),
      familySize: people >= 1 && people <= 20 ? Math.round(people) : state.familySize,
    })
    setSaved(true)
  }

  return (
    <PageShell
      title="Personal Information"
      subtitle="Used for BMI, pantry split, meal planning, and assistant context."
      onBack={onBack}
      backLabel="Back"
      action={
        <button type="button" className="text-sm font-semibold text-lavender" onClick={save}>
          {saved ? 'Saved' : 'Save'}
        </button>
      }
    >
      <div className="nm-card space-y-4 p-4">
        <Field label="Weight unit">
          <div className="flex rounded-full bg-mist p-1">
            {(['kg', 'lb'] as const).map((unit) => (
              <button
                key={unit}
                type="button"
                onClick={() => {
                  setUnitWeight(unit)
                  setSaved(false)
                }}
                className={`flex-1 rounded-full py-2 text-sm font-semibold ${
                  state.unitWeight === unit ? 'bg-lavender text-white' : 'text-mute'
                }`}
              >
                {unit}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Height (cm)" hint="Between 100 and 250 cm.">
          <TextInput
            type="number"
            value={height}
            onChange={(e) => {
              setHeight(e.target.value)
              setSaved(false)
            }}
          />
        </Field>
        <Field label="Family size" hint="Only used to split weekly cooking oil estimates.">
          <TextInput
            type="number"
            min={1}
            max={20}
            value={family}
            onChange={(e) => {
              setFamily(e.target.value)
              setSaved(false)
            }}
          />
        </Field>
        <Field label="Current conditions" hint="Optional. Examples: type 2 diabetes, hypertension.">
          <TextArea
            rows={3}
            value={conditions}
            onChange={(e) => {
              setConditions(e.target.value)
              setSaved(false)
            }}
            placeholder="e.g. diabetes, high blood pressure"
          />
        </Field>
        <Field label="Foods to avoid">
          <TextArea
            rows={3}
            value={avoid}
            onChange={(e) => {
              setAvoid(e.target.value)
              setSaved(false)
            }}
            placeholder="e.g. peanuts, shellfish"
          />
        </Field>
      </div>
      <button type="button" className="nm-btn w-full" onClick={save}>
        {saved ? 'Saved' : 'Save information'}
      </button>
    </PageShell>
  )
}

export function EditProfileScreen({ onBack }: { onBack: () => void }) {
  const { user, updateProfile } = useAuth()
  const { state, setDisplayName } = useNutri()
  const fileRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(user?.full_name || state.displayName)
  const [preview, setPreview] = useState<string | null>(user?.profile_picture || null)
  const [pictureDirty, setPictureDirty] = useState(false)
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const avatar = preview || photos.avatar

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    setBusy(true)
    try {
      const stable = await cloneGalleryBlob(file)
      const dataUrl = await shrinkPhoto(stable, 480, 0.7)
      setPreview(dataUrl)
      setPictureDirty(true)
      setSaved(false)
    } catch {
      setError('Could not read that photo. Try a JPG or PNG.')
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const save = async () => {
    const next = name.trim() || 'Friend'
    setName(next)
    setDisplayName(next)
    setError(null)
    setBusy(true)
    try {
      const payload: { full_name: string; profile_picture?: string | null } = { full_name: next }
      if (pictureDirty) payload.profile_picture = preview
      await updateProfile(payload)
      setPictureDirty(false)
      setSaved(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save profile')
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageShell title="Edit Profile" subtitle="Update your name and profile photo." onBack={onBack}>
      <div className="nm-card flex flex-col items-center gap-3 p-5">
        <button
          type="button"
          className="relative rounded-full active:scale-95 transition-transform"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          aria-label="Change profile photo"
        >
          <img src={avatar} alt="" className="h-24 w-24 rounded-full object-cover" />
          <span className="absolute bottom-0 right-0 rounded-full bg-lavender px-2 py-1 text-[10px] font-semibold text-white shadow-raised">
            Edit
          </span>
        </button>
        <div className="flex gap-3">
          <button
            type="button"
            className="text-[13px] font-semibold text-lavender"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
          >
            Change photo
          </button>
          {preview ? (
            <button
              type="button"
              className="text-[13px] font-semibold text-mute"
              disabled={busy}
              onClick={() => {
                setPreview(null)
                setPictureDirty(true)
                setSaved(false)
              }}
            >
              Remove
            </button>
          ) : null}
        </div>
        <p className="text-center text-[12px] text-mute">Tap the photo to choose from gallery or camera roll.</p>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => void pickPhoto(e.target.files?.[0])}
        />
      </div>
      <div className="nm-card p-4">
        <Field label="Display name">
          <TextInput
            value={name}
            maxLength={40}
            onChange={(e) => {
              setName(e.target.value)
              setSaved(false)
            }}
          />
        </Field>
      </div>
      {error ? <p className="text-center text-[13px] text-red-600">{error}</p> : null}
      <button type="button" className="nm-btn w-full" onClick={() => void save()} disabled={busy}>
        {busy ? 'Saving…' : saved ? 'Saved' : 'Save profile'}
      </button>
    </PageShell>
  )
}

export function HistoryScreen({
  onBack,
  onOpenReports,
}: {
  onBack: () => void
  onOpenReports: () => void
}) {
  const { state, deleteMeal } = useNutri()
  const meals = [...state.meals].sort((a, b) => (a.dateKey === b.dateKey ? b.time.localeCompare(a.time) : b.dateKey.localeCompare(a.dateKey)))

  return (
    <PageShell
      title="History"
      subtitle="Meals you have logged on this device."
      onBack={onBack}
      backLabel="More"
      action={
        <button type="button" className="text-sm font-semibold text-lavender" onClick={onOpenReports}>
          Reports
        </button>
      }
    >
      {meals.length === 0 ? (
        <EmptyState
          title="No meals yet"
          body="Use the Scan button to photograph a meal, then add it. Logged meals will appear here."
        />
      ) : (
        <MenuGroup>
          {meals.slice(0, 40).map((meal) => (
            <div key={meal.id} className="flex items-center gap-3 px-3.5 py-3">
              {meal.preview ? (
                <img src={meal.preview} alt="" className="h-11 w-11 rounded-xl object-cover" />
              ) : (
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-lavender-soft text-xs font-semibold text-lavender">
                  {Math.round(meal.calories)}
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold text-ink">{meal.name}</span>
                <span className="block text-[12px] text-mute">
                  {meal.dateKey} · {meal.time} · {Math.round(meal.calories)} kcal
                </span>
              </span>
              <button
                type="button"
                className="text-[12px] font-semibold text-red-600"
                onClick={() => deleteMeal(meal.id)}
              >
                Delete
              </button>
            </div>
          ))}
        </MenuGroup>
      )}
    </PageShell>
  )
}

export function SavedScreen({ onBack, onOpenPlan }: { onBack: () => void; onOpenPlan: () => void }) {
  const { state } = useNutri()
  const plan = state.mealPlan

  return (
    <PageShell title="Saved Items" subtitle="Plans and lists kept on this phone." onBack={onBack} backLabel="More">
      {!plan ? (
        <EmptyState
          title="Nothing saved yet"
          body="Generate a meal plan from Home. The current plan and its grocery list will show here."
        />
      ) : (
        <MenuGroup>
          <MenuRow
            title="Current meal plan"
            hint={`${plan.meals.length} meals · ${plan.conditions || 'general'}`}
            tint="#BAE6FD"
            onClick={onOpenPlan}
          />
          <MenuRow
            title="Grocery list"
            hint={`${state.grocery.filter((g) => !g.checked).length} items remaining`}
            tint="#FFEDD5"
            onClick={onOpenPlan}
          />
        </MenuGroup>
      )}
      <StatusBanner
        tone="info"
        title="Favorites coming later"
        body="Pinning individual dishes will arrive with cloud sync. For now, your active plan is the saved reference."
      />
    </PageShell>
  )
}

export function LogoutScreen({
  onBack,
  onConfirm,
}: {
  onBack: () => void
  onConfirm: () => void
}) {
  const { logout, user } = useAuth()
  const { resetAll } = useNutri()
  const { resetPrefs } = usePrefs()
  const [confirm, setConfirm] = useState(false)

  return (
    <PageShell
      title="Log Out"
      subtitle={user ? `Signed in as ${user.email}` : 'End your session on this device.'}
      onBack={onBack}
    >
      <button
        type="button"
        className="nm-btn w-full"
        onClick={() => {
          logout()
          onConfirm()
        }}
      >
        Log out
      </button>

      <StatusBanner
        tone="warn"
        title="Optional: clear local data"
        body="Logging out keeps meals on this phone. Clear data removes meals, health notes, pantry, chat, and preferences."
      />
      {!confirm ? (
        <button type="button" className="nm-btn w-full bg-ink" onClick={() => setConfirm(true)}>
          Clear data on this phone
        </button>
      ) : (
        <div className="nm-card space-y-3 p-4">
          <p className="text-sm text-ink">Delete everything stored locally and return to the welcome screen?</p>
          <div className="flex gap-2">
            <button
              type="button"
              className="nm-btn flex-1 bg-ink"
              onClick={() => {
                resetAll()
                resetPrefs()
                logout()
                onConfirm()
              }}
            >
              Delete & reset
            </button>
            <button type="button" className="nm-btn flex-1" onClick={() => setConfirm(false)}>
              Keep
            </button>
          </div>
        </div>
      )}
      <button type="button" className="nm-btn-ghost w-full" onClick={onBack}>
        Cancel
      </button>
    </PageShell>
  )
}
