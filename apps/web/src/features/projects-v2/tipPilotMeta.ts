/** Pilot milestone challenge ids for Tip Calculator (shared persistent file tree). */
export const TIP_CALCULATOR_MILESTONES = [
  {
    id: 'js-project-tip-calculator-total',
    challengeId: 'js-project-tip-total-001',
    title: 'Calculate the Total',
  },
  {
    id: 'js-project-tip-calculator-validate',
    challengeId: 'js-project-tip-validate-002',
    title: 'Validate the Inputs',
  },
  {
    id: 'js-project-tip-calculator-breakdown',
    challengeId: 'js-project-tip-breakdown-003',
    title: 'Tip Breakdown',
  },
  {
    id: 'js-project-tip-calculator-receipt',
    challengeId: 'js-project-tip-receipt-004',
    title: 'Show the Receipt',
  },
] as const

export type TipMilestone = (typeof TIP_CALCULATOR_MILESTONES)[number]
