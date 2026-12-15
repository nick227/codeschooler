// Validation rules. Pure functions: values in, results out. No DOM code.

export function validateEmail(value) {
  // { ok: true } when value has exactly one "@" with text on both
  // sides, otherwise { ok: false, error: "invalid-email" }.
  return { ok: true };
}

export function validateField(field, value) {
  // Return null when the value is valid, otherwise an error code:
  //   "required"      — field.required and the value is blank after trimming
  //   "invalid-email" — field.type is "email" and a non-blank value fails validateEmail
  return null;
}

export function validateForm(schema, values) {
  // Run validateField for every field in the schema.
  // Return { ok: true } or { ok: false, errors: { fieldName: code, ... } }.
  return { ok: true };
}
