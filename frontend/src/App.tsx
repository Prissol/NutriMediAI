import { useEffect, useState } from 'react'
import { useAuth } from './AuthContext'
import { applyShellMode } from './lib/device'
import { BottomNav, type NavId } from './components/BottomNav'
import { PwaInstallBanner } from './components/PwaInstallBanner'
import type { OverlayId } from './lib/navigation'
import type { ScanMode, TabId } from './lib/types'
import { AccountScreen } from './screens/AccountScreen'
import { AuthScreen } from './screens/AuthScreen'
import { AssistantScreen } from './screens/AssistantScreen'
import { FeatureHub, MoreMenu, type FeatureCard } from './screens/FeatureHub'
import { FitnessScreen } from './screens/FitnessScreen'
import { GoalsScreen } from './screens/GoalsScreen'
import {
  AboutScreen,
  ContactSupportScreen,
  FaqScreen,
  GettingStartedScreen,
  HelpScreen,
  PrivacyScreen,
  ReportProblemScreen,
  TermsScreen,
  TroubleshootingScreen,
} from './screens/HelpScreen'
import { HealthScreen } from './screens/HealthScreen'
import { MealPlanScreen } from './screens/MealPlanScreen'
import { NotificationsScreen } from './screens/NotificationsScreen'
import { PantryScreen } from './screens/PantryScreen'
import {
  EditProfileScreen,
  HistoryScreen,
  LogoutScreen,
  PersonalInfoScreen,
  ProfileScreen,
  SavedScreen,
} from './screens/ProfileScreens'
import { GroceryScreen } from './screens/GroceryScreen'
import { ReportsScreen } from './screens/ReportsScreen'
import { RemindersScreen } from './screens/RemindersScreen'
import { ScanScreen } from './screens/ScanScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { TodayScreen } from './screens/TodayScreen'
import { WaterScreen } from './screens/WaterScreen'
import { WelcomeScreen } from './screens/WelcomeScreen'
import { YouScreen } from './screens/YouScreen'
import { hasCompletedWelcome, markWelcomeDone, resetWelcome } from './lib/welcome'
import { NutriStoreProvider } from './store/NutriStore'
import { PrefsProvider } from './store/PrefsStore'

type ReturnTo = 'root' | 'today' | 'you' | 'plan' | 'settings' | 'help' | 'profile' | 'saved'

export default function App() {
  const { user, token, loading: authLoading, logout } = useAuth()
  const [tab, setTab] = useState<TabId>('today')
  const [tabKey, setTabKey] = useState(0)
  const [overlay, setOverlay] = useState<OverlayId | null>(null)
  const [scanMode, setScanMode] = useState<ScanMode>('food')
  const [welcomed, setWelcomed] = useState(() => hasCompletedWelcome())
  const [section, setSection] = useState<NavId>('home')
  const [atRoot, setAtRoot] = useState(true)
  const [returnTo, setReturnTo] = useState<ReturnTo>('root')

  useEffect(() => applyShellMode(), [])
  const authed = Boolean(token && user)

  const showRoot = () => {
    setOverlay(null)
    setAtRoot(true)
    setReturnTo('root')
  }

  const openOverlay = (id: OverlayId, back: ReturnTo = 'root') => {
    setAtRoot(false)
    setReturnTo(back)
    setOverlay(id)
    setTabKey((k) => k + 1)
  }

  const openScan = (mode: ScanMode) => {
    setScanMode(mode)
    setOverlay(null)
    setAtRoot(false)
    setTab('scan')
    setTabKey((k) => k + 1)
  }

  const openFeature = (card: FeatureCard) => {
    setAtRoot(false)
    setReturnTo('root')
    setTabKey((k) => k + 1)
    if (card.overlay) {
      setOverlay(card.overlay)
      return
    }
    setOverlay(null)
    if (card.scan) setScanMode(card.scan)
    if (card.tab) setTab(card.tab)
  }

  const leaveOverlay = () => {
    if (returnTo === 'today') {
      setOverlay(null)
      setReturnTo('root')
      setTab('today')
      setAtRoot(false)
      return
    }
    if (returnTo === 'you') {
      setOverlay(null)
      setReturnTo('root')
      setTab('you')
      setAtRoot(false)
      return
    }
    if (returnTo === 'plan') {
      setOverlay('plan')
      setReturnTo('root')
      return
    }
    if (returnTo === 'settings') {
      setOverlay('settings')
      setReturnTo('root')
      return
    }
    if (returnTo === 'help') {
      setOverlay('help')
      setReturnTo('root')
      return
    }
    if (returnTo === 'profile') {
      setOverlay('profile')
      setReturnTo('root')
      return
    }
    if (returnTo === 'saved') {
      setOverlay('saved')
      setReturnTo('root')
      return
    }
    setOverlay(null)
    setAtRoot(true)
  }

  const goNav = (id: NavId) => {
    setSection(id)
    showRoot()
    setTabKey((k) => k + 1)
  }

  const finishWelcome = () => {
    markWelcomeDone()
    setWelcomed(true)
  }

  const replayWelcome = () => {
    resetWelcome()
    setWelcomed(false)
    showRoot()
    setSection('home')
  }

  const afterLogout = () => {
    logout()
    resetWelcome()
    setWelcomed(false)
    showRoot()
    setSection('home')
  }

  const renderOverlay = () => {
    if (!overlay) return null
    switch (overlay) {
      case 'pantry':
        return <PantryScreen onBack={leaveOverlay} onBottle={() => openScan('bottle')} />
      case 'plan':
        return (
          <MealPlanScreen
            onBack={leaveOverlay}
            onGrocery={() => {
              setReturnTo('plan')
              setOverlay('grocery')
            }}
          />
        )
      case 'grocery':
        return <GroceryScreen onBack={leaveOverlay} />
      case 'reports':
        return <ReportsScreen onBack={leaveOverlay} />
      case 'reminders':
        return <RemindersScreen onBack={leaveOverlay} />
      case 'notifications':
        return <NotificationsScreen onBack={leaveOverlay} />
      case 'goals':
        return <GoalsScreen onBack={leaveOverlay} />
      case 'assistant':
        return <AssistantScreen onBack={leaveOverlay} />
      case 'account':
        return <AccountScreen onBack={leaveOverlay} />
      case 'water':
        return <WaterScreen onBack={leaveOverlay} />
      case 'settings':
        return (
          <SettingsScreen
            onBack={leaveOverlay}
            onOpen={(id) => openOverlay(id, 'settings')}
            onReplayWelcome={replayWelcome}
          />
        )
      case 'help':
        return <HelpScreen onBack={leaveOverlay} onOpen={(id) => openOverlay(id, 'help')} />
      case 'profile':
        return (
          <ProfileScreen
            onBack={leaveOverlay}
            onEdit={() => openOverlay('edit-profile', 'profile')}
            onPersonal={() => openOverlay('personal-info', 'profile')}
          />
        )
      case 'personal-info':
        return <PersonalInfoScreen onBack={leaveOverlay} />
      case 'edit-profile':
        return <EditProfileScreen onBack={leaveOverlay} />
      case 'history':
        return (
          <HistoryScreen
            onBack={leaveOverlay}
            onOpenReports={() => openOverlay('reports', 'root')}
          />
        )
      case 'saved':
        return (
          <SavedScreen
            onBack={leaveOverlay}
            onOpenPlan={() => openOverlay('plan', 'saved')}
          />
        )
      case 'about':
        return <AboutScreen onBack={leaveOverlay} />
      case 'privacy':
        return <PrivacyScreen onBack={leaveOverlay} />
      case 'terms':
        return <TermsScreen onBack={leaveOverlay} />
      case 'faq':
        return <FaqScreen onBack={leaveOverlay} />
      case 'contact':
        return <ContactSupportScreen onBack={leaveOverlay} />
      case 'report-problem':
        return <ReportProblemScreen onBack={leaveOverlay} />
      case 'getting-started':
        return <GettingStartedScreen onBack={leaveOverlay} onReplayWelcome={replayWelcome} />
      case 'troubleshooting':
        return <TroubleshootingScreen onBack={leaveOverlay} />
      case 'logout':
        return <LogoutScreen onBack={leaveOverlay} onConfirm={afterLogout} />
      default:
        return null
    }
  }

  if (authLoading) {
    return (
      <div className="nm-phone flex items-center justify-center bg-mist">
        <p className="text-sm font-medium text-mute">Loading…</p>
      </div>
    )
  }

  return (
    <PrefsProvider>
      <NutriStoreProvider displayName={user?.full_name || 'Friend'}>
        <div className="nm-phone">
          <div
            key={`${section}-${tab}-${overlay}-${tabKey}-${atRoot}`}
            className={`flex min-h-0 flex-1 flex-col fade-swap ${
              welcomed && authed && !atRoot && tab !== 'scan' && !overlay ? 'pt-12' : ''
            }`}
          >
            {welcomed && authed && atRoot && section === 'home' && (
              <FeatureHub onPick={openFeature} onProfile={() => openOverlay('profile')} />
            )}
            {welcomed && authed && atRoot && section === 'more' && <MoreMenu onPick={openFeature} />}
            {welcomed && authed && !atRoot && overlay && renderOverlay()}
            {authed && !atRoot && !overlay && tab === 'today' && <TodayScreen onScan={() => openScan('food')} />}
            {authed && !atRoot && !overlay && tab === 'health' && <HealthScreen />}
            {authed && !atRoot && !overlay && tab === 'fitness' && <FitnessScreen />}
            {authed && !atRoot && !overlay && tab === 'you' && (
              <YouScreen
                onAccount={() => openOverlay('account', 'you')}
                onProfile={() => openOverlay('profile', 'you')}
                onSettings={() => openOverlay('settings', 'you')}
              />
            )}
            {authed && !atRoot && !overlay && tab === 'scan' && <div className="flex-1 bg-black" />}
          </div>

          {!welcomed && <WelcomeScreen onDone={finishWelcome} />}
          {welcomed && !authed && <AuthScreen />}

          {welcomed && authed && !atRoot && tab !== 'scan' && !overlay && (
            <div className="absolute inset-x-0 top-0 z-30 bg-mist/90 px-3 pt-[max(0.35rem,env(safe-area-inset-top))] backdrop-blur-md fold:px-6">
              <div className="nm-page-inner nm-page-inner--wide flex h-11 items-end">
                <button type="button" onClick={showRoot} className="mb-1 px-1 text-[15px] font-medium text-lavender">
                  {section === 'more' ? '‹ More' : '‹ Home'}
                </button>
              </div>
            </div>
          )}

          {welcomed && authed && (atRoot || tab !== 'scan') && (
            <BottomNav active={section} onChange={goNav} onScan={() => openScan('food')} />
          )}

          {welcomed && <PwaInstallBanner />}

          {welcomed && authed && !atRoot && tab === 'scan' && !overlay && (
            <ScanScreen
              key={scanMode}
              initialMode={scanMode}
              onClose={() => {
                showRoot()
              }}
              onAdded={() => {
                setSection('home')
                setOverlay(null)
                setAtRoot(false)
                setTab('today')
                setTabKey((k) => k + 1)
              }}
            />
          )}
        </div>
      </NutriStoreProvider>
    </PrefsProvider>
  )
}
