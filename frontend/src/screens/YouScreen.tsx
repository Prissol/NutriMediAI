import { useAuth } from '../AuthContext'
import { MenuGroup, MenuRow, PageShell } from '../components/PageShell'
import { photos } from '../lib/photos'
import { useNutri } from '../store/NutriStore'

export function YouScreen({
  onAccount,
  onProfile,
  onSettings,
}: {
  onAccount: () => void
  onProfile?: () => void
  onSettings?: () => void
}) {
  const { user } = useAuth()
  const { state } = useNutri()
  const avatar = user?.profile_picture || photos.avatar
  const title = user?.full_name || state.displayName

  return (
    <PageShell title={title} subtitle="Your space on this device.">
      <div className="nm-card flex items-center gap-3 p-4">
        <img src={avatar} alt="" className="h-14 w-14 rounded-full object-cover" />
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-ink">{title}</p>
          <p className="text-[12px] text-mute">{state.heightCm} cm · family {state.familySize}</p>
        </div>
      </div>

      <MenuGroup>
        <MenuRow title="My profile" hint="Overview" tint="#F3E8FF" onClick={onProfile || onAccount} />
        <MenuRow title="Account" hint="Name and delete data" tint="#E0E7FF" onClick={onAccount} />
        {onSettings ? <MenuRow title="Settings" hint="Preferences" tint="#EDE9FE" onClick={onSettings} /> : null}
      </MenuGroup>
    </PageShell>
  )
}
