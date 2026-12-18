/**
 * Awards (a.k.a. milestones) derived from authoritative progress. Pure and
 * side-effect free: the server evaluates it for every profile view, so the UI
 * never decides what a user has earned. Rules are the MVP set carried over
 * from the original profile page; add granular milestones here.
 */
export interface AwardStats {
  totalXp: number
  completedChallengeCount: number
}

export interface AwardDefinition {
  id: string
  title: string
  description: string
  icon: string
  xpBonus: number
  requirement: string
  isUnlocked: (stats: AwardStats) => boolean
}

export interface Award extends Omit<AwardDefinition, 'isUnlocked'> {
  unlocked: boolean
}

export const AWARD_DEFINITIONS: readonly AwardDefinition[] = [
  { id: 'first-code', title: 'First Code', description: 'Wrote and checked your first working program.', icon: '✨', xpBonus: 25, requirement: 'Complete 1 challenge', isUnlocked: (s) => s.completedChallengeCount >= 1 || s.totalXp > 0 },
  { id: 'syntax-master', title: 'Syntax Master', description: 'Executed 3 or more challenges with clean syntax.', icon: '⚡', xpBonus: 50, requirement: 'Complete 3 challenges', isUnlocked: (s) => s.completedChallengeCount >= 3 },
  { id: 'build-streak', title: 'Build Streak', description: 'Earned 100+ total XP from completed lessons.', icon: '🚀', xpBonus: 75, requirement: 'Reach 100 total XP', isUnlocked: (s) => s.totalXp >= 100 },
  { id: 'bullseye', title: 'Bullseye', description: 'Solved challenges cleanly on the first pass.', icon: '🎯', xpBonus: 50, requirement: 'Complete 2 challenges first pass', isUnlocked: (s) => s.completedChallengeCount >= 2 },
  { id: 'concept-conqueror', title: 'Concept Conqueror', description: 'Completed 5+ JavaScript learning challenges.', icon: '🧠', xpBonus: 100, requirement: 'Complete 5 challenges', isUnlocked: (s) => s.completedChallengeCount >= 5 },
  { id: 'code-scholar', title: 'Code Scholar', description: 'Earned 200+ total XP across curriculum tracks.', icon: '🏆', xpBonus: 150, requirement: 'Reach 200 total XP', isUnlocked: (s) => s.totalXp >= 200 },
]

export function evaluateAwards(stats: AwardStats): Award[] {
  return AWARD_DEFINITIONS.map(({ isUnlocked, ...award }) => ({ ...award, unlocked: isUnlocked(stats) }))
}
