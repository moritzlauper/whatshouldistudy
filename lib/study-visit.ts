import { ANSWER_BANDS, TIME_BANDS } from './study-groups.ts'

/** A segment starts with an interaction. Idle gaps contribute at most one minute. */
export class ActiveVisit {
  private last: number | null = null
  private elapsed = 0

  interact(now: number) {
    if (this.last !== null) this.elapsed += Math.max(0,Math.min(60_000, now - this.last))
    this.last = now
  }

  finish(now: number, answered: number): string[] | null {
    if (this.last === null) return null
    this.interact(now)
    const minutes = this.elapsed / 60_000
    const answers = answered < 15 ? 0 : answered < 30 ? 1 : answered < 45 ? 2 : answered < 60 ? 3 : answered === 60 ? 4 : 5
    const time = minutes < 1 ? 0 : minutes < 3 ? 1 : minutes < 5 ? 2 : minutes < 10 ? 3 : minutes < 20 ? 4 : 5
    this.last = null
    this.elapsed = 0
    return ['visit',ANSWER_BANDS[answers],TIME_BANDS[time]]
  }
}
