import type { VitalEntry } from './types'

export const CLINICIAN_LINE =
  'This is your record, not a reading from the app. Contact your clinician if you are worried.'

export function vitalOutOfRange(v: VitalEntry) {
  if (v.kind === 'bp') {
    const s = v.systolic ?? 0
    const d = v.diastolic ?? 0
    return s >= 140 || s > 0 && s < 90 || d >= 90 || d > 0 && d < 60
  }
  if (v.kind === 'sugar') {
    const n = v.sugar ?? 0
    if (v.sugarTiming === 'after-meal') return n >= 180 || n > 0 && n < 70
    return n >= 126 || n > 0 && n < 70
  }
  if (v.kind === 'heart') {
    const n = v.bpm ?? 0
    return n >= 110 || n > 0 && n < 50
  }
  if (v.kind === 'sleep') {
    const n = v.sleepHours ?? 0
    return n > 0 && n < 5
  }
  return false
}

export function vitalLabel(v: VitalEntry) {
  if (v.kind === 'bp') return `${v.systolic ?? '—'}/${v.diastolic ?? '—'} mmHg`
  if (v.kind === 'sugar') return `${v.sugar ?? '—'} mg/dL`
  if (v.kind === 'heart') return `${v.bpm ?? '—'} bpm`
  return `${v.sleepHours ?? '—'} h`
}
