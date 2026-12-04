import { useState } from 'react'
import {
  Field,
  MenuGroup,
  MenuRow,
  PageShell,
  SectionLabel,
  StatusBanner,
  TextInput,
  ToggleRow,
} from '../components/PageShell'
import type { OverlayId } from '../lib/navigation'
import { useNutri } from '../store/NutriStore'
import { usePrefs } from '../store/PrefsStore'

type SettingsView =
  | 'hub'
  | 'account'
  | 'appearance'
  | 'notifications'
  | 'privacy'
  | 'general'

export function SettingsScreen({
  onBack,
  onOpen,
  onReplayWelcome,
}: {
  onBack: () => void
  onOpen: (id: OverlayId) => void
  onReplayWelcome?: () => void
}) {
  const [view, setView] = useState<SettingsView>('hub')
  const { state, setUnitWeight, setHeightCm, setProfile, resetAll } = useNutri()
  const {
    prefs,
    version,
    setTheme,
    setLanguage,
    setNotificationsMaster,
    setAnalyticsOptIn,
    setShareHealthInsights,
    resetPrefs,
  } = usePrefs()

  const [height, setHeight] = useState(String(state.heightCm))
  const [family, setFamily] = useState(String(state.familySize))
  const [resetConfirm, setResetConfirm] = useState(false)

  const saveBody = () => {
    const cm = Number(height)
    const people = Number(family)
    if (cm >= 100 && cm <= 250) setHeightCm(Math.round(cm))
    if (people >= 1 && people <= 20) setProfile({ familySize: Math.round(people) })
  }

  if (view === 'account') {
    return (
      <PageShell title="Account Settings" subtitle="Profile and body measurements used across the app." onBack={() => setView('hub')} backLabel="Settings">
        <MenuGroup>
          <MenuRow title="My profile" hint={state.displayName} onClick={() => onOpen('profile')} tint="#F3E8FF" />
          <MenuRow title="Personal information" hint="Conditions and foods to avoid" onClick={() => onOpen('personal-info')} tint="#E0E7FF" />
          <MenuRow title="Edit profile" hint="Display name" onClick={() => onOpen('edit-profile')} tint="#FCE7F3" />
        </MenuGroup>
        <SectionLabel>Account preferences</SectionLabel>
        <div className="nm-card space-y-4 p-4">
          <Field label="Weight unit">
            <div className="flex rounded-full bg-mist p-1">
              {(['kg', 'lb'] as const).map((unit) => (
                <button
                  key={unit}
                  type="button"
                  onClick={() => setUnitWeight(unit)}
                  className={`flex-1 rounded-full py-2 text-sm font-semibold ${
                    state.unitWeight === unit ? 'bg-lavender text-white' : 'text-mute'
                  }`}
                >
                  {unit}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Height (cm)">
            <TextInput type="number" value={height} onChange={(e) => setHeight(e.target.value)} onBlur={saveBody} />
          </Field>
          <Field label="Family size" hint="Used only for weekly oil estimates.">
            <TextInput type="number" min={1} value={family} onChange={(e) => setFamily(e.target.value)} onBlur={saveBody} />
          </Field>
        </div>
      </PageShell>
    )
  }

  if (view === 'appearance') {
    return (
      <PageShell title="App Appearance" subtitle="Theme and language for this device." onBack={() => setView('hub')} backLabel="Settings">
        <SectionLabel>Theme</SectionLabel>
        <MenuGroup>
          {(
            [
              { id: 'light', label: 'Light', hint: 'Soft mist background' },
              { id: 'dark', label: 'Dark', hint: 'Dimmed surfaces' },
              { id: 'system', label: 'System', hint: 'Follow device setting' },
            ] as const
          ).map((opt) => (
            <MenuRow
              key={opt.id}
              title={opt.label}
              hint={opt.hint}
              tint="#EDE9FE"
              onClick={() => setTheme(opt.id)}
              trailing={
                prefs.theme === opt.id ? (
                  <span className="text-sm font-semibold text-lavender">On</span>
                ) : undefined
              }
            />
          ))}
        </MenuGroup>
        <SectionLabel>Language</SectionLabel>
        <MenuGroup>
          <MenuRow
            title="English"
            hint="Default language"
            tint="#DBEAFE"
            onClick={() => setLanguage('en')}
            trailing={prefs.language === 'en' ? <span className="text-sm font-semibold text-lavender">On</span> : undefined}
          />
        </MenuGroup>
        <StatusBanner tone="info" title="More languages later" body="Additional locales will ship with cloud localization. Preference is saved on this phone." />
      </PageShell>
    )
  }

  if (view === 'notifications') {
    return (
      <PageShell title="Notifications" subtitle="Master switch and reminder preferences." onBack={() => setView('hub')} backLabel="Settings">
        <MenuGroup>
          <ToggleRow
            label="Enable notifications"
            description="Allows reminder alerts when the browser permits them."
            on={prefs.notificationsMaster}
            onChange={setNotificationsMaster}
          />
        </MenuGroup>
        <MenuGroup>
          <MenuRow
            title="Reminder preferences"
            hint="Meals, water, medication, quiet hours"
            tint="#FFE4E6"
            onClick={() => onOpen('notifications')}
          />
        </MenuGroup>
        {!prefs.notificationsMaster && (
          <StatusBanner tone="warn" title="Notifications paused" body="Individual reminder toggles stay saved, but alerts will not be requested until you turn this back on." />
        )}
      </PageShell>
    )
  }

  if (view === 'privacy') {
    return (
      <PageShell title="Privacy & Security" subtitle="Control how data is used on this device." onBack={() => setView('hub')} backLabel="Settings">
        <MenuGroup>
          <ToggleRow
            label="Share health insights locally"
            description="Lets the on-device assistant use conditions you typed. No cloud upload from this toggle."
            on={prefs.shareHealthInsights}
            onChange={setShareHealthInsights}
          />
          <ToggleRow
            label="Anonymous product analytics"
            description="Not sent today. Kept off until a privacy-reviewed analytics path exists."
            on={prefs.analyticsOptIn}
            onChange={setAnalyticsOptIn}
          />
        </MenuGroup>
        <MenuGroup>
          <MenuRow title="Privacy policy" onClick={() => onOpen('privacy')} tint="#E0F2FE" />
          <MenuRow title="Terms & conditions" onClick={() => onOpen('terms')} tint="#E0E7FF" />
          <MenuRow title="Manage account data" hint="View or clear local data" onClick={() => onOpen('account')} tint="#FEF3C7" />
        </MenuGroup>
        <StatusBanner
          tone="info"
          title="Account security"
          body="Cloud login and password management are prepared in the project but not required for local use. They will activate when API auth is wired."
        />
      </PageShell>
    )
  }

  if (view === 'general') {
    return (
      <PageShell title="General" subtitle="App information and resets." onBack={() => setView('hub')} backLabel="Settings">
        <MenuGroup>
          <MenuRow title="About NutriMed" hint={`Version ${version}`} onClick={() => onOpen('about')} tint="#E8D4F0" />
          <MenuRow title="Help Center" onClick={() => onOpen('help')} tint="#DBEAFE" />
          {onReplayWelcome ? (
            <MenuRow
              title="Show welcome screens"
              hint="Replay the introduction"
              tint="#F3E8FF"
              onClick={onReplayWelcome}
            />
          ) : null}
        </MenuGroup>
        <SectionLabel>Reset</SectionLabel>
        <MenuGroup>
          <MenuRow
            title="Reset preferences"
            hint="Theme, language, and privacy toggles"
            tint="#FEE2E2"
            onClick={() => {
              resetPrefs()
            }}
            trailing={<span className="text-[12px] font-semibold text-lavender">Reset</span>}
          />
        </MenuGroup>
        {!resetConfirm ? (
          <button type="button" className="w-full py-2 text-sm font-semibold text-red-600" onClick={() => setResetConfirm(true)}>
            Delete all app data on this phone
          </button>
        ) : (
          <div className="nm-card space-y-3 p-4">
            <p className="text-sm text-ink">This clears meals, vitals, pantry, chat, and preferences.</p>
            <div className="flex gap-2">
              <button
                type="button"
                className="nm-btn flex-1 bg-ink"
                onClick={() => {
                  resetAll()
                  resetPrefs()
                  setResetConfirm(false)
                  onBack()
                }}
              >
                Delete
              </button>
              <button type="button" className="nm-btn flex-1" onClick={() => setResetConfirm(false)}>
                Keep
              </button>
            </div>
          </div>
        )}
      </PageShell>
    )
  }

  return (
    <PageShell title="Settings" subtitle="Account, appearance, notifications, and privacy." onBack={onBack} backLabel="More">
      <SectionLabel>Account settings</SectionLabel>
      <MenuGroup>
        <MenuRow title="Personal information" hint="Height, family, conditions" onClick={() => setView('account')} tint="#E0E7FF" />
        <MenuRow title="Profile management" hint={state.displayName} onClick={() => onOpen('edit-profile')} tint="#F3E8FF" />
        <MenuRow title="Account preferences" hint="Units and household size" onClick={() => setView('account')} tint="#FCE7F3" />
      </MenuGroup>

      <SectionLabel>App preferences</SectionLabel>
      <MenuGroup>
        <MenuRow
          title="Dark / light mode"
          hint={prefs.theme === 'system' ? 'System' : prefs.theme === 'dark' ? 'Dark' : 'Light'}
          onClick={() => setView('appearance')}
          tint="#EDE9FE"
        />
        <MenuRow title="Language" hint="English" onClick={() => setView('appearance')} tint="#DBEAFE" />
        <MenuRow title="App appearance" hint="Theme and language" onClick={() => setView('appearance')} tint="#E0F2FE" />
      </MenuGroup>

      <SectionLabel>Notifications</SectionLabel>
      <MenuGroup>
        <MenuRow
          title="Enable / disable"
          hint={prefs.notificationsMaster ? 'On' : 'Off'}
          onClick={() => setView('notifications')}
          tint="#FFE4E6"
        />
        <MenuRow title="Notification preferences" hint="Reminder types" onClick={() => setView('notifications')} tint="#FEF3C7" />
        <MenuRow title="Reminder preferences" hint="Times and quiet hours" onClick={() => onOpen('notifications')} tint="#FFEDD5" />
      </MenuGroup>

      <SectionLabel>Privacy & security</SectionLabel>
      <MenuGroup>
        <MenuRow title="Privacy preferences" onClick={() => setView('privacy')} tint="#D1FAE5" />
        <MenuRow title="Data management" hint="Clear local data" onClick={() => setView('general')} tint="#ECFCCB" />
        <MenuRow title="Account security" onClick={() => setView('privacy')} tint="#A7F3D0" />
      </MenuGroup>

      <SectionLabel>General</SectionLabel>
      <MenuGroup>
        <MenuRow title="App information" hint={`v${version}`} onClick={() => setView('general')} tint="#E8D4F0" />
        <MenuRow title="Reset preferences" onClick={() => setView('general')} tint="#F3E8FF" />
        {onReplayWelcome ? (
          <MenuRow title="Show welcome screens" hint="Replay introduction" onClick={onReplayWelcome} tint="#EDE9FE" />
        ) : null}
      </MenuGroup>
    </PageShell>
  )
}
