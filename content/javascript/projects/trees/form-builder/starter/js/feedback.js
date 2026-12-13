// Shows validation results on the page. Decides nothing about validity.

export const MESSAGES = {
  required: 'This field is required.',
  'invalid-email': 'Enter an email like name@example.com.',
  'too-short': 'This is too short.',
};

export function showFieldErrors(form, schema, errors) {
  // Milestone 3: for every field, find #<name>-error. Show MESSAGES[code] when
  // the field has an error (and set aria-invalid="true" on its input);
  // otherwise hide the error and remove aria-invalid.
}

export function renderSummary(feedback, schema, result) {
  // Milestone 3: when result.ok, show "Thanks — your account is ready." with
  // the class "is-ok". Otherwise show "Please fix: " followed by the labels of
  // the fields with errors, in schema order, joined with ", ".
}

export function renderSubmitted(section, schema, values) {
  // Milestone 4: list "Label: value" for each field; password fields show "••••••••".
}
