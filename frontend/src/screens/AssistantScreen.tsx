import { useEffect, useRef, useState } from 'react'
import { EmptyState, PageShell, StatusBanner } from '../components/PageShell'
import { getAiHealth } from '../lib/api'
import { useNutri } from '../store/NutriStore'
import { usePrefs } from '../store/PrefsStore'

export function AssistantScreen({ onBack }: { onBack: () => void }) {
  const { state, sendChat, clearChat } = useNutri()
  const { prefs } = usePrefs()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [aiReady, setAiReady] = useState<boolean | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const inFlight = useRef(false)

  useEffect(() => {
    let alive = true
    getAiHealth()
      .then((h) => {
        if (alive) setAiReady(h.configured)
      })
      .catch(() => {
        if (alive) setAiReady(false)
      })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [state.chat.length, busy])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const value = text.trim()
    if (!value || busy || inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setText('')
    try {
      await sendChat(value)
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  return (
    <PageShell
      title="Assistant"
      subtitle="Ask about today’s meals, water, goals, and general nutrition."
      onBack={onBack}
      action={
        <button type="button" onClick={clearChat} className="text-xs font-semibold text-mute" disabled={busy}>
          Clear
        </button>
      }
      className="!pb-28"
    >
      {aiReady === false && (
        <StatusBanner
          tone="warn"
          title="Cloud AI unavailable"
          body="The backend could not confirm an OpenAI key. Replies may fall back to on-device guidance until OPENAI_API_KEY is set on the server."
        />
      )}
      {aiReady === true && (
        <StatusBanner
          tone="info"
          title="Live AI assistant"
          body="Responses come from the secure backend. This is wellness information, not a diagnosis or prescription."
        />
      )}
      {!prefs.shareHealthInsights && (
        <StatusBanner
          tone="warn"
          title="Health context limited"
          body="Turn on “Share health insights locally” in Settings → Privacy to include conditions you typed."
        />
      )}

      <div ref={listRef} className="flex min-h-[40vh] flex-col gap-2 overflow-y-auto no-scrollbar">
        {state.chat.length === 0 && !busy && (
          <EmptyState title="Ask about today" body="Try “How is my protein?” or “What should I change at dinner?”" />
        )}
        {state.chat.map((m) => (
          <div
            key={m.id}
            className={`max-w-[90%] whitespace-pre-wrap rounded-card px-3 py-2 text-sm leading-relaxed fade-swap ${
              m.role === 'user' ? 'ml-auto bg-lavender text-white' : 'nm-card text-ink'
            }`}
          >
            {m.text}
          </div>
        ))}
        {busy && <div className="nm-card max-w-[90%] px-3 py-2 text-sm text-mute">Thinking…</div>}
      </div>

      <form className="sticky bottom-0 mt-auto flex gap-2 bg-mist/95 pb-2 pt-2 backdrop-blur" onSubmit={submit}>
        <textarea
          className="max-h-28 min-h-[48px] flex-1 resize-none rounded-2xl bg-white px-3 py-3 shadow-card outline-none"
          placeholder="Ask a nutrition question"
          value={text}
          rows={1}
          disabled={busy}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              void submit(e as unknown as React.FormEvent)
            }
          }}
        />
        <button type="submit" className="nm-btn px-4 self-end" disabled={busy || !text.trim()}>
          Send
        </button>
      </form>
    </PageShell>
  )
}
