import { useState } from 'react'
import { photos } from '../lib/photos'

const slides = [
  {
    image: photos.welcomeScan,
    kicker: 'Welcome',
    title: 'NutriMed',
    body: 'See the meal. Know the numbers. Point the camera or pick from gallery — calories and macros appear before you log.',
  },
  {
    image: photos.welcome,
    kicker: 'Today',
    title: 'A calmer way to see your day',
    body: 'Calories, protein, carbs, fat, and fibre in one quiet screen.',
  },
  {
    image: photos.weekMood,
    kicker: 'This week',
    title: 'Kitchen, plans, and the numbers you keep',
    body: 'One bottle photo, a meal plan, and a grocery list that stays on your phone.',
  },
]

export function WelcomeScreen({ onDone }: { onDone: () => void }) {
  const [index, setIndex] = useState(0)
  const [imgBroken, setImgBroken] = useState(false)
  const slide = slides[index]
  const last = index === slides.length - 1
  const imageSrc = imgBroken && index === 0 ? photos.scanMood : slide.image

  const next = () => {
    if (last) onDone()
    else {
      setImgBroken(false)
      setIndex((n) => n + 1)
    }
  }

  return (
    <div className="absolute inset-0 z-50 bg-ink">
      <img
        key={imageSrc}
        src={imageSrc}
        alt=""
        className="absolute inset-0 h-full w-full object-cover fade-swap"
        onError={() => setImgBroken(true)}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/60 to-ink/15" />
      <div className="relative flex h-full flex-col justify-end px-6 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-16 text-white">
        <div className="mx-auto w-full max-w-md fold:max-w-lg">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-lavender">{slide.kicker}</p>
          <h1 className="mt-3 text-4xl font-semibold leading-tight fold:text-5xl">{slide.title}</h1>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/85">{slide.body}</p>
          <div className="mt-8 flex items-center gap-2">
            {slides.map((item, i) => (
              <button
                key={`${item.kicker}-${i}`}
                type="button"
                aria-label={`Slide ${i + 1}`}
                onClick={() => {
                  setImgBroken(false)
                  setIndex(i)
                }}
                className={`h-1.5 rounded-full transition-all duration-motion ease-out ${i === index ? 'w-8 bg-white' : 'w-2 bg-white/40'}`}
              />
            ))}
          </div>
          <button type="button" className="nm-btn mt-6 w-full" onClick={next}>
            {last ? 'Get started' : 'Continue'}
          </button>
          {!last && (
            <button type="button" className="mt-3 w-full text-sm text-white/80" onClick={onDone}>
              Skip
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
