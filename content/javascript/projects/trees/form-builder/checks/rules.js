// Pure rule checks (no DOM). A fixed schema keeps these checks stable when the
// learner later edits data/signup.json.
import { validateEmail, validateField, validateForm } from '../js/validators.js';

export { validateEmail, validateField };

export const BASIC_SCHEMA = {
  title: 'Join',
  submitLabel: 'Join',
  fields: [
    { name: 'name', label: 'Name', type: 'text', required: true },
    { name: 'email', label: 'Email', type: 'email', required: true },
  ],
};

export function validateBasic(values) {
  return validateForm(BASIC_SCHEMA, values);
}
