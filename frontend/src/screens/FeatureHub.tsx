import type { ReactNode } from 'react'
import { useAuth } from '../AuthContext'
import { MenuGroup, MenuRow, SectionLabel } from '../components/PageShell'
import { Screen } from '../components/Screen'
import { parseDateKey, toDateKey } from '../lib/dates'
import type { OverlayId } from '../lib/navigation'
import { mealPhoto, photos } from '../lib/photos'
import type { ScanMode, TabId } from '../lib/types'
import { useNutri } from '../store/NutriStore'

export type FeatureCard = {
  title: string
  hint: string
  tint: string
  wash?: string
  icon: ReactNode
  tab?: TabId
  scan?: ScanMode
  overlay?: OverlayId
}

const icon = (path: string, size = 22) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <path d={path} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const todayCard: FeatureCard = {
  title: 'Today',
  hint: 'Calories and macros',
  tint: '#DDD6FE',
  icon: icon('M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5z'),
  tab: 'today',
}

const homeActions: FeatureCard[] = [
  {
    title: 'Meal progress',
    hint: 'Weekly and monthly',
    tint: '#E8D4F0',
    wash: '#F8F2FA',
    icon: icon('M4 16l4-5 3 3 5-7 4 4'),
    overlay: 'reports',
  },
  {
    title: 'Meal planner',
    hint: 'Breakfast through snack',
    tint: '#BAE6FD',
    wash: '#F0F9FF',
    icon: icon('M4 6h16M4 12h16M4 18h10'),
    overlay: 'plan',
  },
]

type MoreItem = {
  title: string
  hint: string
  tint: string
  icon: ReactNode
  tab?: TabId
  overlay?: OverlayId
}

type MoreSection = { label: string; items: MoreItem[] }

const moreSections: MoreSection[] = [
  {
    label: 'Account',
    items: [
      { title: 'My Profile', hint: 'Overview of your profile', tint: '#F3E8FF', icon: icon('M12 8a3.2 3.2 0 1 0 0 .01M5 19c1.5-3.2 3.8-4.8 7-4.8s5.5 1.6 7 4.8', 18), overlay: 'profile' },
      { title: 'Personal Information', hint: 'Height, conditions, household', tint: '#E0E7FF', icon: icon('M8 7h8M8 12h8M8 17h5M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z', 18), overlay: 'personal-info' },
      { title: 'Edit Profile', hint: 'Display name', tint: '#FCE7F3', icon: icon('M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z', 18), overlay: 'edit-profile' },
    ],
  },
  {
    label: 'My Activity',
    items: [
      { title: 'History', hint: 'Logged meals', tint: '#DBEAFE', icon: icon('M12 8v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 18), overlay: 'history' },
      { title: 'Saved Items', hint: 'Plans and lists', tint: '#FFEDD5', icon: icon('M6 4h12v16l-6-3-6 3V4z', 18), overlay: 'saved' },
      { title: 'Previous Reports', hint: 'Weekly and monthly charts', tint: '#E8D4F0', icon: icon('M4 16l4-5 3 3 5-7 4 4', 18), overlay: 'reports' },
    ],
  },
  {
    label: 'Preferences',
    items: [
      { title: 'Notifications', hint: 'Reminders and quiet hours', tint: '#FFE4E6', icon: icon('M6 8a6 6 0 1 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9zM10 21h4', 18), overlay: 'notifications' },
      { title: 'Settings', hint: 'Account, appearance, privacy', tint: '#E0E7FF', icon: icon('M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4', 18), overlay: 'settings' },
    ],
  },
  {
    label: 'Tools',
    items: [
      { title: 'Water', hint: 'Glasses toward today’s goal', tint: '#E0F2FE', icon: icon('M12 3s6 6.2 6 10.2A6 6 0 0 1 6 13.2C6 9.2 12 3 12 3z', 18), overlay: 'water' },
      { title: 'Fitness', hint: 'Weight, movement, streak', tint: '#FEF3C7', icon: icon('M6 8v8M18 8v8M9 6v12M15 6v12M6 12h3M15 12h3', 18), tab: 'fitness' },
      { title: 'Health', hint: 'Notes, medicine, files', tint: '#FCE7F3', icon: icon('M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 11c0 5.6-7 10-7 10z', 18), tab: 'health' },
      { title: 'Goals', hint: 'Calories, water, minutes', tint: '#ECFCCB', icon: icon('M12 3v3M12 18v3M3 12h3M18 12h3M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 18), overlay: 'goals' },
      { title: 'Grocery', hint: 'List from the plan', tint: '#FFEDD5', icon: icon('M6 6h15l-1.5 9h-12L6 6zM6 6 5 3H2', 18), overlay: 'grocery' },
      { title: 'Pantry', hint: 'Weekly bottle photo', tint: '#D1FAE5', icon: icon('M8 3h8l1 4H7l1-4zM6 7h12v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V7z', 18), overlay: 'pantry' },
      { title: 'Assistant', hint: 'Ask about today', tint: '#A7F3D0', icon: icon('M5 6h14v9H8l-3 3V6z', 18), overlay: 'assistant' },
    ],
  },
  {
    label: 'Support',
    items: [
      { title: 'Help Center', hint: 'Guides and troubleshooting', tint: '#E0F2FE', icon: icon('M12 17h.01M9.5 9a2.5 2.5 0 1 1 3.2 2.4c-.8.4-1.2.9-1.2 1.8V14', 18), overlay: 'help' },
      { title: 'Frequently Asked Questions', hint: 'Quick answers', tint: '#DBEAFE', icon: icon('M4 6h16M4 12h10M4 18h7', 18), overlay: 'faq' },
      { title: 'Contact Support', hint: 'Send feedback', tint: '#D1FAE5', icon: icon('M4 6h16v12H4V6zM4 8l8 5 8-5', 18), overlay: 'contact' },
      { title: 'Report a Problem', hint: 'Describe a bug', tint: '#FFE4E6', icon: icon('M12 9v4M12 17h.01M10.3 4.3 2.8 17a1.5 1.5 0 0 0 1.3 2.2h15.8a1.5 1.5 0 0 0 1.3-2.2L13.7 4.3a1.5 1.5 0 0 0-2.6 0z', 18), overlay: 'report-problem' },
    ],
  },
  {
    label: 'Information',
    items: [
      { title: 'About the App', hint: 'Version and AI limits', tint: '#EDE9FE', icon: icon('M12 16v-4M12 8h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 18), overlay: 'about' },
      { title: 'Privacy Policy', hint: 'How data is handled', tint: '#E0F2FE', icon: icon('M12 3l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z', 18), overlay: 'privacy' },
      { title: 'Terms & Conditions', hint: 'Usage terms', tint: '#E0E7FF', icon: icon('M8 6h8M8 10h8M8 14h5M6 3h12a1 1 0 0 1 1 1v16l-4-2-4 2-4-2-4 2V4a1 1 0 0 1 1-1z', 18), overlay: 'terms' },
    ],
  },
  {
    label: 'Account Actions',
    items: [
      { title: 'Log Out', hint: 'Clear local data or reset', tint: '#FEE2E2', icon: icon('M10 17l-5-5 5-5M5 12h11M14 5h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-4', 18), overlay: 'logout' },
    ],
  },
]

export function FeatureHub({
  onPick,
  onProfile,
}: {
  onPick: (card: FeatureCard) => void
  onProfile?: () => void
}) {
  const { user } = useAuth()
  const { state } = useNutri()
  const avatar = user?.profile_picture || photos.avatar
  const title = user?.full_name || state.displayName

  return (
    <Screen rail="hub">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] text-mute">NutriMed</p>
          <h1 className="truncate text-[26px] font-semibold leading-tight tracking-tight text-ink fold:text-[28px]">
            {title}
          </h1>
        </div>
        <button type="button" onClick={onProfile} className="shrink-0 rounded-full active:scale-95 transition-transform" aria-label="Open profile">
          <img src={avatar} alt="" className="h-11 w-11 rounded-full object-cover fold:h-12 fold:w-12" />
        </button>
      </header>

      <h2 className="mx-auto mt-6 max-w-md text-center text-[26px] font-semibold leading-[1.12] tracking-tight text-ink fold:mt-7 fold:text-[30px]">
        Better habits.
        <br />
        Clearer meals.
      </h2>

      <TodaySummary onOpen={() => onPick(todayCard)} />

      <p className="mt-6 text-center text-[17px] font-semibold leading-snug tracking-tight text-ink fold:text-[18px]">
        Meals that follow your health
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3 fold:grid-cols-3 wide:grid-cols-4">
        {homeActions.map((card) => (
          <button
            key={card.title}
            type="button"
            onClick={() => onPick(card)}
            className="nm-card flex min-h-[124px] flex-col items-start justify-between p-4 text-left transition-transform duration-motion ease-out active:scale-[0.98] fold:min-h-[140px]"
            style={{ background: card.wash }}
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl text-ink" style={{ background: card.tint }}>
              {card.icon}
            </span>
            <span>
              <span className="block text-[15px] font-semibold leading-tight text-ink fold:text-[16px]">{card.title}</span>
              <span className="mt-0.5 block text-[12px] leading-snug text-mute">{card.hint}</span>
            </span>
          </button>
        ))}
      </div>
    </Screen>
  )
}

function shareOf(value: number, goal: number) {
  return goal > 0 ? Math.min(100, Math.round((value / goal) * 100)) : 0
}

function TodaySummary({ onOpen }: { onOpen: () => void }) {
  const { state, selectedDate, totalsForDay, activityForDay, mealsForDay } = useNutri()
  const totals = totalsForDay(selectedDate)
  const activity = activityForDay(selectedDate)
  const meals = mealsForDay(selectedDate)
  const goals = state.goals
  const left = Math.max(0, goals.calories - totals.calories)
  const macros = [
    { label: 'Protein', value: totals.protein, goal: goals.protein, unit: 'g', color: '#925DA8' },
    { label: 'Carbs', value: totals.carbs, goal: goals.carbs, unit: 'g', color: '#D97706' },
    { label: 'Fat', value: totals.fat, goal: goals.fat, unit: 'g', color: '#F4A89A' },
    { label: 'Fibre', value: totals.fibre, goal: goals.fibre, unit: 'g', color: '#7D9B8A' },
  ]
  const waterShare = shareOf(activity.waterMl, goals.waterMl)

  const plates = meals.length
    ? meals.map((meal) => ({
        key: meal.id,
        src: meal.preview || mealPhoto(meal.id.split('').reduce((n, c) => n + c.charCodeAt(0), 0)),
        name: meal.name,
        kcal: meal.calories,
      }))
    : [
        { key: 'sample-breakfast', src: photos.breakfast, name: 'Sample plate', kcal: null },
        { key: 'sample-lunch', src: photos.salad, name: 'Sample plate', kcal: null },
        { key: 'sample-dinner', src: photos.pasta, name: 'Sample plate', kcal: null },
      ]

  const plateClass = plates.length <= 3 ? 'min-w-0 text-left' : 'w-[112px] shrink-0 text-left'
  const isToday = selectedDate === toDateKey()
  const dayName = parseDateKey(selectedDate).toLocaleDateString('en', { weekday: 'long' })
  const headline = meals.length === 0
    ? `${isToday ? 'Today' : dayName} is still open`
    : `${Math.round(totals.calories)} kcal logged`
  const detail = meals.length === 0
    ? 'Protein, carbs, fat, and fibre stay empty until a meal is added.'
    : `${Math.round(left)} kcal still open. The bars are protein, carbs, fat, and fibre against the goal.`

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={onOpen}
        className="nm-card w-full overflow-hidden p-0 text-left active:scale-[0.99] transition-transform duration-motion ease-out"
      >
        <div className="bg-[#F6F0F8] px-4 pb-3.5 pt-4 dark-panel">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-lavender">Daily insight</p>
          <p className="mt-1 text-[20px] font-semibold leading-tight tracking-tight text-ink">{headline}</p>
          <p className="mt-1 text-[13px] leading-relaxed text-mute">{detail}</p>
        </div>
        <div className="flex items-end justify-between gap-3 px-4 pt-4">
          <div>
            <p className="text-[28px] font-semibold leading-none tabular-nums text-ink">{Math.round(left)}</p>
            <p className="mt-1 text-[12px] text-mute">kcal left · {meals.length} {meals.length === 1 ? 'meal' : 'meals'}</p>
          </div>
          <p className="text-[12px] tabular-nums text-mute">{Math.round(totals.calories)} eaten</p>
        </div>

        <div className="mt-4 flex items-end justify-between gap-2 px-4">
          {macros.map((row) => {
            const share = shareOf(row.value, row.goal)
            return (
              <div key={row.label} className="flex min-w-0 flex-1 flex-col items-center">
                <span className="text-[12px] font-semibold tabular-nums text-ink">
                  {Math.round(row.value)}
                  <span className="text-[10px] font-medium text-mute">{row.unit}</span>
                </span>
                <span className="mt-1.5 flex h-16 w-7 items-end overflow-hidden rounded-full bg-mist">
                  <span
                    className="block w-full rounded-full transition-all duration-motion ease-out"
                    style={{ height: `${row.value > 0 ? Math.max(share, 8) : 0}%`, background: row.color }}
                  />
                </span>
                <span className="mt-1.5 text-[11px] font-medium text-ink">{row.label}</span>
                <span className="text-[10px] tabular-nums text-mute">/{row.goal}</span>
              </div>
            )
          })}
        </div>

        <div className="mt-4 px-4 pb-4">
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="font-medium text-ink">Water</span>
            <span className="tabular-nums text-mute">
              {Math.round(activity.waterMl)} / {goals.waterMl}ml
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-mist">
            <div
              className="h-full rounded-full transition-all duration-motion ease-out"
              style={{ width: `${waterShare}%`, background: '#38BDF8' }}
            />
          </div>
        </div>
      </button>

      <div className="mt-4">
        <p className="text-[13px] font-semibold text-ink">{meals.length ? 'Logged plates' : 'Sample plates'}</p>
        <div className={`mt-2 ${plates.length <= 3 ? 'grid grid-cols-3 gap-2.5' : 'flex gap-2.5 overflow-x-auto no-scrollbar pb-1'}`}>
          {plates.map((plate) => (
            <button key={plate.key} type="button" onClick={onOpen} className={plateClass}>
              <img src={plate.src} alt="" className="h-28 w-full rounded-2xl object-cover shadow-card" />
              <p className="mt-1.5 truncate text-[12px] font-semibold text-ink">{plate.name}</p>
              <p className="text-[11px] text-mute">{plate.kcal == null ? 'Not logged' : `${Math.round(plate.kcal)} kcal`}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

export function MoreMenu({ onPick }: { onPick: (card: FeatureCard) => void }) {
  return (
    <Screen rail="hub">
      <header>
        <p className="text-[13px] text-mute">NutriMed</p>
        <h1 className="text-[26px] font-semibold leading-tight tracking-tight text-ink fold:text-[28px]">More</h1>
        <p className="mt-1 max-w-xl text-sm text-mute">Account, activity, tools, and support.</p>
      </header>

      <div className="mt-5 grid grid-cols-1 gap-4 fold:grid-cols-2">
        {moreSections.map((section) => (
          <div key={section.label} className="min-w-0">
            <SectionLabel>{section.label}</SectionLabel>
            <div className="mt-1.5">
              <MenuGroup>
                {section.items.map((item) => (
                  <MenuRow
                    key={item.title}
                    title={item.title}
                    hint={item.hint}
                    tint={item.tint}
                    icon={item.icon}
                    danger={item.overlay === 'logout'}
                    onClick={() =>
                      onPick({
                        title: item.title,
                        hint: item.hint,
                        tint: item.tint,
                        icon: item.icon,
                        tab: item.tab,
                        overlay: item.overlay,
                      })
                    }
                  />
                ))}
              </MenuGroup>
            </div>
          </div>
        ))}
      </div>
    </Screen>
  )
}
