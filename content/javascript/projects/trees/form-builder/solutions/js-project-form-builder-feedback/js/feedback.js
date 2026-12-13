// Shows validation results on the page. Decides nothing about validity.

export const MESSAGES = {
  required: 'This field is required.',
  'invalid-email': 'Enter an email like name@example.com.',
  'too-short': 'This is too short.',
};

export function showFieldErrors(form, schema, errors) {
  for (const field of schema.fields) {
    const error = form.querySelector(`#${field.name}-error`);
    const input = form.querySelector(`#field-${field.name}`);
    const code = errors[field.name];
    if (!error) continue;
    error.textContent = code ? MESSAGES[code] ?? code : '';
    error.hidden = !code;
    if (input) {
      if (code) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
  }
}

export function renderSummary(feedback, schema, result) {
  feedback.hidden = false;
  if (result.ok) {
    feedback.className = 'feedback is-ok';
    feedback.textContent = 'Thanks — your account is ready.';
    return;
  }
  const labels = schema.fields.filter((field) => result.errors[field.name]).map((field) => field.label);
  feedback.className = 'feedback';
  feedback.textContent = `Please fix: ${labels.join(', ')}`;
}

export function renderSubmitted(section, schema, values) {
  // Milestone 4: list "Label: value" for each field; password fields show "••••••••".
}
