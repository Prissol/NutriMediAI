import { NotificationsScreen } from './NotificationsScreen'

/** @deprecated Prefer NotificationsScreen — kept for older overlay routes. */
export function RemindersScreen({ onBack }: { onBack: () => void }) {
  return <NotificationsScreen onBack={onBack} />
}
