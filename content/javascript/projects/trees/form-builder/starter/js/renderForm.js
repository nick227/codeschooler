// Builds the form's fields from a schema object (see data/signup.json).
// This file is complete: read it to see how each field gets an input and an
// error element, then use those ids from the other modules.

export function renderForm(form, schema) {
  const rows = schema.fields.map((field) => {
    const row = document.createElement('div');
    row.className = 'field';

    const label = document.createElement('label');
    label.setAttribute('for', `field-${field.name}`);
    label.textContent = field.label;

    const input = document.createElement('input');
    input.id = `field-${field.name}`;
    input.name = field.name;
    input.setAttribute('type', field.type ?? 'text');

    const error = document.createElement('p');
    error.className = 'field-error';
    error.id = `${field.name}-error`;
    error.hidden = true;

    row.append(label, input, error);
    return row;
  });

  const submit = document.createElement('button');
  submit.setAttribute('type', 'submit');
  submit.textContent = schema.submitLabel ?? 'Submit';
  form.replaceChildren(...rows, submit);
}

// Collects { fieldName: value } for every field in the schema.
export function readValues(form, schema) {
  const values = {};
  for (const field of schema.fields) {
    const input = form.querySelector(`#field-${field.name}`);
    values[field.name] = input ? input.value : '';
  }
  return values;
}
