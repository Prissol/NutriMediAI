export function calcBmi(kg: number, heightCm: number) {
  if (!kg || !heightCm) return null
  const m = heightCm / 100
  return Math.round((kg / (m * m)) * 10) / 10
}

export type BmiCategory = {
  label: string
  tone: string
  note: string
}

/** Separate scale from brand lavender — screening only */
export function bmiCategory(bmi: number): BmiCategory {
  if (bmi < 18.5) {
    return {
      label: 'Underweight',
      tone: '#38BDF8',
      note: 'BMI is a screening number, not a verdict.',
    }
  }
  if (bmi < 25) {
    return {
      label: 'Healthy range',
      tone: '#34D399',
      note: 'BMI is a screening number, not a verdict.',
    }
  }
  if (bmi < 30) {
    return {
      label: 'Overweight',
      tone: '#FBBF24',
      note: 'BMI is a screening number, not a verdict.',
    }
  }
  return {
    label: 'Obese range',
    tone: '#F87171',
    note: 'BMI is a screening number, not a verdict.',
  }
}

export function bmiMarkerPercent(bmi: number) {
  const min = 15
  const max = 40
  const clamped = Math.min(max, Math.max(min, bmi))
  return ((clamped - min) / (max - min)) * 100
}

export function kgToLb(kg: number) {
  return Math.round(kg * 2.20462 * 10) / 10
}

export function lbToKg(lb: number) {
  return Math.round((lb / 2.20462) * 10) / 10
}
