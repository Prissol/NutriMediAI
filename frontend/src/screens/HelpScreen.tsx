import { useState, type ReactNode } from 'react'
import { MenuGroup, MenuRow, PageShell, SectionLabel, StatusBanner, TextArea, TextInput, Field } from '../components/PageShell'
import type { OverlayId } from '../lib/navigation'
import { APP_VERSION } from '../lib/prefs'

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  return (
    <button
      type="button"
      onClick={() => setOpen((v) => !v)}
      className="w-full border-t border-ink/[0.06] px-3.5 py-3 text-left first:border-t-0"
    >
      <span className="flex items-start justify-between gap-3">
        <span className="text-[15px] font-semibold text-ink">{q}</span>
        <span className="text-mute" aria-hidden>
          {open ? '−' : '+'}
        </span>
      </span>
      {open ? <p className="mt-2 text-[13px] leading-relaxed text-mute">{a}</p> : null}
    </button>
  )
}

export function HelpScreen({ onBack, onOpen }: { onBack: () => void; onOpen: (id: OverlayId) => void }) {
  return (
    <PageShell title="Help Center" subtitle="Guides, answers, and ways to reach support." onBack={onBack} backLabel="More">
      <SectionLabel>Getting started</SectionLabel>
      <MenuGroup>
        <MenuRow title="Introduction" hint="What NutriMed does" onClick={() => onOpen('getting-started')} tint="#E8D4F0" />
        <MenuRow title="How to use the app" hint="Day-to-day flow" onClick={() => onOpen('getting-started')} tint="#F3E8FF" />
      </MenuGroup>

      <SectionLabel>Frequently asked questions</SectionLabel>
      <MenuGroup>
        <MenuRow title="FAQ" hint="Common questions" onClick={() => onOpen('faq')} tint="#DBEAFE" />
      </MenuGroup>

      <SectionLabel>Troubleshooting</SectionLabel>
      <MenuGroup>
        <MenuRow title="Common problems" hint="Camera, data, alerts" onClick={() => onOpen('troubleshooting')} tint="#FEF3C7" />
      </MenuGroup>

      <SectionLabel>Contact & support</SectionLabel>
      <MenuGroup>
        <MenuRow title="Contact support" onClick={() => onOpen('contact')} tint="#D1FAE5" />
        <MenuRow title="Report a problem" onClick={() => onOpen('report-problem')} tint="#FFE4E6" />
        <MenuRow title="Submit feedback" onClick={() => onOpen('contact')} tint="#ECFCCB" />
      </MenuGroup>

      <SectionLabel>Important information</SectionLabel>
      <MenuGroup>
        <MenuRow title="Privacy policy" onClick={() => onOpen('privacy')} tint="#E0F2FE" />
        <MenuRow title="Terms & conditions" onClick={() => onOpen('terms')} tint="#E0E7FF" />
        <MenuRow title="About NutriMed" hint={`v${APP_VERSION}`} onClick={() => onOpen('about')} tint="#EDE9FE" />
      </MenuGroup>

      <StatusBanner
        tone="warn"
        title="Not medical advice"
        body="NutriMed supports tracking and education. It does not diagnose, prescribe, or replace care from a clinician."
      />
    </PageShell>
  )
}

export function GettingStartedScreen({
  onBack,
  onReplayWelcome,
}: {
  onBack: () => void
  onReplayWelcome?: () => void
}) {
  const steps = [
    {
      title: '1. Set your profile',
      body: 'Open More → Personal Information. Add height, optional conditions, and foods to avoid so plans and insights stay relevant.',
    },
    {
      title: '2. Log meals',
      body: 'Tap Scan, photograph a plate or pick from gallery, check calories, then Add to today.',
    },
    {
      title: '3. Follow Today',
      body: 'From Home, open Today to see calories left, macros, water, and logged plates for the selected day.',
    },
    {
      title: '4. Plan the week',
      body: 'Use AI meal planner on Home for a template plan, then open Grocery for the checklist. Pantry tracks cooking oil with a weekly bottle photo.',
    },
    {
      title: '5. Health & fitness',
      body: 'More → Fitness for weight and activity. More → Health for vitals, medications, appointments, and files you choose to store locally.',
    },
  ]

  return (
    <PageShell title="Getting Started" subtitle="A short path through the main features." onBack={onBack} backLabel="Help">
      <div className="nm-card overflow-hidden p-0">
        <img
          src="/welcome-scan.png"
          alt="NutriMed food scan preview"
          className="h-44 w-full object-cover object-center"
        />
        <div className="p-4">
          <h2 className="text-sm font-semibold text-ink">Introduction</h2>
          <p className="mt-2 text-[13px] leading-relaxed text-mute">
            NutriMed is a mobile nutrition companion. Scan a meal or pick from gallery to estimate calories and macros, then keep water, goals, pantry, and health notes on your phone.
          </p>
          {onReplayWelcome ? (
            <button type="button" className="nm-btn mt-4 w-full" onClick={onReplayWelcome}>
              Show welcome screens
            </button>
          ) : null}
        </div>
      </div>
      {steps.map((step) => (
        <section key={step.title} className="nm-card p-4">
          <h2 className="text-sm font-semibold text-ink">{step.title}</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-mute">{step.body}</p>
        </section>
      ))}
    </PageShell>
  )
}

export function FaqScreen({ onBack }: { onBack: () => void }) {
  const faqs = [
    {
      q: 'Is NutriMed a medical device?',
      a: 'No. It is a lifestyle and tracking app. Always follow your clinician for diagnosis, medication, and treatment decisions.',
    },
    {
      q: 'Where is my data stored?',
      a: 'On this device in browser local storage. Clearing site data or using Log Out → Clear data removes it. Cloud sync is not active in this build.',
    },
    {
      q: 'Why do scanned meals show round numbers?',
      a: 'Scan currently prepares editable estimates on-device. Vision-based analysis will use the backend OpenAI integration when you configure an API key on the server—never in the app bundle.',
    },
    {
      q: 'Can I change units?',
      a: 'Yes. Settings → Account settings or Personal Information lets you switch weight between kg and lb and set height in centimeters.',
    },
    {
      q: 'Do reminders work when the app is closed?',
      a: 'Reminders store preferences and can send a browser test notification when permission is granted. Reliable background scheduling depends on the browser and is limited on mobile web.',
    },
    {
      q: 'What does the assistant know?',
      a: 'It uses today’s logged meals, water, goals, pantry gap, and conditions you typed. It cannot prescribe medication or replace urgent care.',
    },
  ]

  return (
    <PageShell title="FAQ" subtitle="Tap a question to expand the answer." onBack={onBack} backLabel="Help">
      <div className="overflow-hidden rounded-[22px] bg-white shadow-card">
        {faqs.map((item) => (
          <FaqItem key={item.q} q={item.q} a={item.a} />
        ))}
      </div>
    </PageShell>
  )
}

export function TroubleshootingScreen({ onBack }: { onBack: () => void }) {
  const items = [
    {
      title: 'Camera will not open',
      body: 'Use HTTPS or localhost. Grant camera permission in the browser. If denied, use the gallery fallback on the Scan screen.',
    },
    {
      title: 'Meals disappeared',
      body: 'Local data can be cleared by the browser, private mode, or Delete data. Export is not available yet—avoid clearing site storage if you need history.',
    },
    {
      title: 'Notifications never appear',
      body: 'Enable Notifications in Settings, allow permission when prompted, and check Quiet hours. Mobile Safari may block persistent alerts for web apps.',
    },
    {
      title: 'BMI looks wrong',
      body: 'Confirm height in Personal Information and the latest weight in Fitness. Unit switches convert display for weight; height stays in cm.',
    },
    {
      title: 'Analysis unavailable message',
      body: 'Cloud meal analysis waits for a server-side OpenAI key. The app still lets you log editable estimates so tracking continues.',
    },
  ]

  return (
    <PageShell title="Troubleshooting" subtitle="Common issues and what to try." onBack={onBack} backLabel="Help">
      {items.map((item) => (
        <section key={item.title} className="nm-card p-4">
          <h2 className="text-sm font-semibold text-ink">{item.title}</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-mute">{item.body}</p>
        </section>
      ))}
    </PageShell>
  )
}

export function ContactSupportScreen({ onBack }: { onBack: () => void }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  const submit = () => {
    if (!message.trim()) {
      setError('Please describe how we can help.')
      return
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Enter a valid email or leave it blank.')
      return
    }
    setError('')
    // Local-only feedback capture until a support API exists
    const payload = {
      name: name.trim() || 'Anonymous',
      email: email.trim() || null,
      message: message.trim(),
      at: new Date().toISOString(),
      version: APP_VERSION,
    }
    try {
      const key = 'nutrimed_support_outbox'
      const prev = JSON.parse(localStorage.getItem(key) || '[]') as unknown[]
      localStorage.setItem(key, JSON.stringify([payload, ...prev].slice(0, 20)))
      setSent(true)
      setMessage('')
    } catch {
      setError('Could not save feedback on this device.')
    }
  }

  return (
    <PageShell title="Contact Support" subtitle="Messages are saved on this device until a support channel is connected." onBack={onBack} backLabel="Help">
      {sent && <StatusBanner tone="success" title="Saved locally" body="Your note is stored in an on-device outbox. It is not emailed automatically in this build." />}
      {error && <StatusBanner tone="error" title="Check the form" body={error} />}
      <div className="nm-card space-y-3 p-4">
        <Field label="Name (optional)">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Email (optional)">
          <TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Message">
          <TextArea rows={5} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="How can we help?" />
        </Field>
      </div>
      <button type="button" className="nm-btn w-full" onClick={submit}>
        Submit feedback
      </button>
    </PageShell>
  )
}

export function ReportProblemScreen({ onBack }: { onBack: () => void }) {
  const [area, setArea] = useState('Scan')
  const [detail, setDetail] = useState('')
  const [sent, setSent] = useState(false)

  const submit = () => {
    if (!detail.trim()) return
    const payload = { area, detail: detail.trim(), at: new Date().toISOString(), version: APP_VERSION }
    try {
      const key = 'nutrimed_problem_outbox'
      const prev = JSON.parse(localStorage.getItem(key) || '[]') as unknown[]
      localStorage.setItem(key, JSON.stringify([payload, ...prev].slice(0, 20)))
      setSent(true)
      setDetail('')
    } catch {
      /* ignore */
    }
  }

  return (
    <PageShell title="Report a Problem" subtitle="Help us fix bugs. Reports stay on-device for now." onBack={onBack} backLabel="Help">
      {sent && <StatusBanner tone="success" title="Report saved" body="Thank you. Reports will sync when a support API is available." />}
      <div className="nm-card space-y-3 p-4">
        <Field label="Area">
          <select
            className="w-full rounded-2xl bg-mist px-3 py-3 outline-none"
            value={area}
            onChange={(e) => setArea(e.target.value)}
          >
            {['Scan', 'Today', 'Meal plan', 'Health', 'Fitness', 'Notifications', 'Settings', 'Other'].map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </Field>
        <Field label="What went wrong?">
          <TextArea rows={5} value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="Steps to reproduce, what you expected, what happened." />
        </Field>
      </div>
      <button type="button" className="nm-btn w-full" disabled={!detail.trim()} onClick={submit}>
        Submit report
      </button>
    </PageShell>
  )
}

function LegalBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="nm-card space-y-2 p-4">
      <h2 className="text-sm font-semibold text-ink">{title}</h2>
      <div className="space-y-2 text-[13px] leading-relaxed text-mute">{children}</div>
    </section>
  )
}

export function AboutScreen({ onBack }: { onBack: () => void }) {
  return (
    <PageShell title="About NutriMed" subtitle={`Version ${APP_VERSION}`} onBack={onBack}>
      <div className="nm-card p-4">
        <p className="text-sm leading-relaxed text-mute">
          NutriMed helps you photograph meals, track macros and water, plan simpler weeks, and keep health notes in one calm mobile experience.
        </p>
      </div>
      <LegalBlock title="AI limitations">
        <p>
          On-device estimates and the rule-based assistant are aids, not clinical judgment. Cloud vision analysis (when enabled on the server) can misread portions, ingredients, and cooking methods. Always verify numbers before relying on them.
        </p>
      </LegalBlock>
      <LegalBlock title="Privacy">
        <p>Open More → Privacy Policy for the full on-device data policy. API keys are never stored in the app bundle.</p>
      </LegalBlock>
    </PageShell>
  )
}

export function PrivacyScreen({ onBack }: { onBack: () => void }) {
  return (
    <PageShell title="Privacy Policy" subtitle="How NutriMed handles information in this build." onBack={onBack}>
      <LegalBlock title="Data we store on your device">
        <p>Display name, meals, goals, reminders, pantry weeks, health entries you enter, and preference toggles are saved in local browser storage.</p>
      </LegalBlock>
      <LegalBlock title="Camera and photos">
        <p>Camera access is used only when you scan. Photos you choose to keep with a meal stay on-device. Large images may be discarded if storage quotas are hit.</p>
      </LegalBlock>
      <LegalBlock title="Cloud services">
        <p>
          This frontend does not embed API keys. When meal analysis is enabled, images are sent to your configured backend, which may call OpenAI. Do not enable that path until you accept the provider’s data terms.
        </p>
      </LegalBlock>
      <LegalBlock title="Your choices">
        <p>Use Settings → Privacy, clear local data from Account or Log Out, or reset preferences anytime. Analytics remain off unless you opt in (no network send in this build).</p>
      </LegalBlock>
    </PageShell>
  )
}

export function TermsScreen({ onBack }: { onBack: () => void }) {
  return (
    <PageShell title="Terms & Conditions" subtitle="By using NutriMed you agree to these terms." onBack={onBack}>
      <LegalBlock title="Personal use">
        <p>NutriMed is provided for personal wellness tracking. You are responsible for how you interpret estimates and advice-like text.</p>
      </LegalBlock>
      <LegalBlock title="No emergency use">
        <p>If you have chest pain, fainting, severe hypo/hyperglycemia, allergic reaction, or other emergencies, seek urgent medical care. Do not wait on the app.</p>
      </LegalBlock>
      <LegalBlock title="Accuracy">
        <p>Nutrition figures may be incomplete or incorrect. Confirm critical dietary decisions with a qualified professional.</p>
      </LegalBlock>
      <LegalBlock title="Availability">
        <p>Features may change. Local-only mode may lose data if browser storage is cleared. Cloud accounts, when introduced, will have separate terms.</p>
      </LegalBlock>
    </PageShell>
  )
}
