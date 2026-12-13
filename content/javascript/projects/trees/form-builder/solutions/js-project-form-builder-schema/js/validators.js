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
  const text = typeof value === 'string' ? value.trim() : '';
  if (text === '') return field.required ? 'required' : null;
  if (field.type === 'email' && !validateEmail(text).ok) return 'invalid-email';
  if (typeof field.minLength === 'number' && text.length < field.minLength) return 'too-short';
  return null;
}

export function validateForm(schema, values) {
  const errors = {};
  for (const field of schema.fields) {
    const code = validateField(field, values[field.name]);
    if (code) errors[field.name] = code;
  }
  return Object.keys(errors).length === 0 ? { ok: true } : { ok: false, errors };
}
