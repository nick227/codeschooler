// Validation rules. Pure functions: values in, results out. No DOM code.

export function validateEmail(value) {
  if (typeof value !== 'string') return { ok: false, error: 'invalid-email' };
  const parts = value.split('@');
  if (parts.length !== 2 || parts[0] === '' || parts[1] === '') {
    return { ok: false, error: 'invalid-email' };
  }
  return { ok: true };
}

export function validateField(field, value) {
  // Milestone 2: return null when the value is valid, otherwise an error code:
  //   "required"      — field.required and the value is blank after trimming
  //   "invalid-email" — field.type is "email" and a non-blank value fails validateEmail
  return null;
}

export function validateForm(schema, values) {
  // Milestone 2: run validateField for every field in the schema.
  // Return { ok: true } or { ok: false, errors: { fieldName: code, ... } }.
  return { ok: true };
}
