/** Usage against the daily limit and the monthly allowance, as the server reports it. */
export interface Allowance {
  usedToday: number
  dailyQuota: number
  usedThisMonth: number
  monthlyQuota: number
  remaining: number
  limitedBy: 'day' | 'month' | null
}

/** One short line: what's left under the tighter limit, or when it renews. */
export function allowanceText(allowance: Allowance, noun: string): string {
  if (allowance.limitedBy === 'month') return `You've used this month's ${noun}. It renews on the 1st.`
  if (allowance.limitedBy === 'day') return `You've used today's ${noun}. Try again tomorrow.`
  const monthLeft = allowance.monthlyQuota - allowance.usedThisMonth
  const dayLeft = allowance.dailyQuota - allowance.usedToday
  return monthLeft <= dayLeft ? `${monthLeft} of ${allowance.monthlyQuota} left this month` : `${dayLeft} of ${allowance.dailyQuota} left today`
}
