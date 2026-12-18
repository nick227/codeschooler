const DAY_MS = 86_400_000
const dayIndex = (d: Date) => Math.floor(d.getTime() / DAY_MS)

export interface StreakStats {
  currentStreak: number
  longestStreak: number
  activeDays: number
}

/**
 * Consecutive-day streaks over UTC days with any activity. The current streak
 * stays alive through yesterday, so a learner is not zeroed before they have
 * had a chance to practice today.
 */
export function computeStreaks(activity: Date[], now: Date = new Date()): StreakStats {
  const days = [...new Set(activity.map(dayIndex))].sort((a, b) => a - b)
  let longest = 0
  let run = 0
  days.forEach((day, i) => {
    run = i > 0 && day === days[i - 1]! + 1 ? run + 1 : 1
    longest = Math.max(longest, run)
  })
  const today = dayIndex(now)
  const last = days[days.length - 1]
  const current = last !== undefined && last >= today - 1 ? run : 0
  return { currentStreak: current, longestStreak: longest, activeDays: days.length }
}
