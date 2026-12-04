import type { ReactNode } from 'react'

type Rail = 'default' | 'hub' | 'wide' | 'narrow'

const railClass: Record<Rail, string> = {
  default: 'nm-page-inner',
  hub: 'nm-page-inner nm-page-inner--hub',
  wide: 'nm-page-inner nm-page-inner--wide',
  narrow: 'nm-page-inner nm-page-inner--narrow',
}

/** Shared scroll page shell — keeps Fold content balanced, cover compact. */
export function Screen({
  children,
  rail = 'default',
  className = '',
  innerClassName = '',
  flushTop = false,
}: {
  children: ReactNode
  rail?: Rail
  className?: string
  innerClassName?: string
  /** Hero images that bleed to the top edge */
  flushTop?: boolean
}) {
  return (
    <div className={`nm-page ${flushTop ? 'nm-page--flush' : ''} ${className}`.trim()}>
      <div className={`${railClass[rail]} ${innerClassName}`.trim()}>{children}</div>
    </div>
  )
}
