// Authored checks for the calculation milestones. Exposes the learner's
// calc.js exports so milestone checks can call them directly.
import { calculateTotal, validateTipInputs, tipBreakdown, splitTotal, validatePeople } from '../js/calc.js';

export { calculateTotal, validateTipInputs, tipBreakdown, splitTotal, validatePeople };

export function demoBreakdown() {
  return tipBreakdown(40, 0.25);
}
