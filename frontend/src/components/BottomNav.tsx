export type NavId = 'home' | 'more'

const tabs: { id: NavId; label: string; icon: (active: boolean) => JSX.Element }[] = [
  {
    id: 'home',
    label: 'Home',
    icon: (a) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={a ? '#925DA8' : '#6B6280'} strokeWidth="1.8">
        <path d="M4 10.5L12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5z" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'more',
    label: 'More',
    icon: (a) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={a ? '#925DA8' : '#6B6280'} strokeWidth="1.8">
        <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
        <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
        <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
        <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
      </svg>
    ),
  },
]

export function BottomNav({
  active,
  onChange,
  onScan,
}: {
  active: NavId | null
  onChange: (id: NavId) => void
  onScan: () => void
}) {
  return (
    <nav className="absolute inset-x-0 bottom-0 z-40 bg-gradient-to-t from-mist via-mist/95 to-transparent px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 fold:px-6">
      <div className="nm-card nm-nav-inner flex items-end justify-between px-2 pb-1.5 pt-2">
        <TabButton tab={tabs[0]} active={active === 'home'} onClick={() => onChange('home')} />
        <button
          type="button"
          onClick={onScan}
          className="relative -mt-7 mx-1 flex flex-col items-center"
          aria-label="Scan"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-lavender text-white shadow-raised transition-transform duration-motion ease-out active:scale-90 active:bg-lavender-press">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.8">
              <path d="M7 4H5a1 1 0 0 0-1 1v2M17 4h2a1 1 0 0 1 1 1v2M7 20H5a1 1 0 0 1-1-1v-2M17 20h2a1 1 0 0 0 1-1v-2M8 12h8" strokeLinecap="round" />
            </svg>
          </span>
        </button>
        <TabButton tab={tabs[1]} active={active === 'more'} onClick={() => onChange('more')} />
      </div>
    </nav>
  )
}

function TabButton({
  tab,
  active,
  onClick,
}: {
  tab: (typeof tabs)[number]
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-1 flex-col items-center gap-1 py-1 transition-opacity duration-motion ease-out"
    >
      {tab.icon(active)}
      <span className={`text-[10px] font-semibold ${active ? 'text-lavender' : 'text-mute'}`}>{tab.label}</span>
      <span className={`h-0.5 w-5 rounded-full transition-all duration-motion ease-out ${active ? 'bg-lavender opacity-100' : 'bg-transparent opacity-0'}`} />
    </button>
  )
}
