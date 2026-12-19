export const PROGRAMME_COUNTRIES = ['CH'] as const

export const mayReadPage = (row: { country: string }) => row.country === 'CH'

export function programmeCountry(value: string): string {
  const country = value.trim().toUpperCase()
  if (country !== 'CH') throw new Error(`Unsupported programme country: ${value}`)
  return country
}
