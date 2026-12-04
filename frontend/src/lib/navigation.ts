import type { ScanMode, TabId } from './types'

/** Full-screen destinations opened from Home / More (stack-friendly). */
export type OverlayId =
  | 'pantry'
  | 'plan'
  | 'grocery'
  | 'reports'
  | 'reminders'
  | 'goals'
  | 'assistant'
  | 'account'
  | 'water'
  | 'settings'
  | 'help'
  | 'profile'
  | 'personal-info'
  | 'edit-profile'
  | 'history'
  | 'saved'
  | 'notifications'
  | 'about'
  | 'privacy'
  | 'terms'
  | 'faq'
  | 'contact'
  | 'report-problem'
  | 'getting-started'
  | 'troubleshooting'
  | 'logout'

export type FeatureCard = {
  title: string
  hint: string
  tint: string
  wash?: string
  icon: React.ReactNode
  tab?: TabId
  scan?: ScanMode
  overlay?: OverlayId
}

export const OVERLAY_TITLES: Record<OverlayId, string> = {
  pantry: 'Pantry',
  plan: 'Meal planner',
  grocery: 'Grocery',
  reports: 'Reports',
  reminders: 'Reminders',
  goals: 'Goals',
  assistant: 'Assistant',
  account: 'Account',
  water: 'Water',
  settings: 'Settings',
  help: 'Help Center',
  profile: 'My Profile',
  'personal-info': 'Personal Information',
  'edit-profile': 'Edit Profile',
  history: 'History',
  saved: 'Saved Items',
  notifications: 'Notifications',
  about: 'About NutriMed',
  privacy: 'Privacy Policy',
  terms: 'Terms & Conditions',
  faq: 'Frequently Asked Questions',
  contact: 'Contact Support',
  'report-problem': 'Report a Problem',
  'getting-started': 'Getting Started',
  troubleshooting: 'Troubleshooting',
  logout: 'Log Out',
}
