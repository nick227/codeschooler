// Integration checks: mount the learner's real index.html, fill the generated
// inputs, submit the form, and read what the page shows.
import { bodyHtml } from 'virtual:project';
import schema from '../data/signup.json';
import { mountSignup } from '../js/main.js';
import { BASIC_SCHEMA, validateField } from './rules.js';

export { validateField };

function mount(formSchema) {
  const root = document.getElementById('preview-root');
  root.innerHTML = bodyHtml();
  const app = root.querySelector('#signup-app');
  if (!app) throw new Error('index.html needs <main id="signup-app">');
  mountSignup(app, formSchema);
  return app;
}

function fill(app, values) {
  for (const [name, value] of Object.entries(values)) {
    const input = app.querySelector(`#field-${name}`);
    if (!input) throw new Error(`The form has no input for "${name}"`);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

function submit(app) {
  const button = app.querySelector('#signup-form button[type="submit"]');
  if (!button) throw new Error('The form has no submit button');
  button.click();
}

function state(app) {
  const feedback = app.querySelector('#form-feedback');
  const errors = {};
  for (const error of app.querySelectorAll('.field-error')) {
    if (!error.hidden && error.textContent.trim()) errors[error.id.replace(/-error$/, '')] = error.textContent.trim();
  }
  const invalid = Array.from(app.querySelectorAll('input[aria-invalid="true"]')).map((input) => input.name);
  return { summary: feedback && !feedback.hidden ? feedback.textContent.trim() : '', errors, invalid };
}

export function submitEmpty() {
  const app = mount(BASIC_SCHEMA);
  submit(app);
  return state(app);
}

export function badEmailOnly() {
  const app = mount(BASIC_SCHEMA);
  fill(app, { name: 'Ada', email: 'nope' });
  submit(app);
  return state(app);
}

export function validSubmission() {
  const app = mount(BASIC_SCHEMA);
  fill(app, { name: 'Ada', email: 'ada@example.com' });
  submit(app);
  return state(app);
}

export function fixingClearsErrors() {
  const app = mount(BASIC_SCHEMA);
  submit(app);
  fill(app, { name: 'Ada', email: 'ada@example.com' });
  submit(app);
  return state(app);
}

export function schemaFieldNames() {
  return schema.fields.map((field) => field.name);
}

export function passwordInputType() {
  const app = mount();
  const input = app.querySelector('#field-password');
  return input ? input.getAttribute('type') : null;
}

export function shortPassword() {
  const app = mount();
  fill(app, { name: 'Ada', email: 'ada@example.com', password: 'abc' });
  submit(app);
  return state(app).errors;
}

export function submittedValues() {
  const app = mount();
  fill(app, { name: 'Ada', email: 'ada@example.com', password: 'correct horse' });
  submit(app);
  const section = app.querySelector('#submitted');
  return {
    visible: Boolean(section && !section.hidden),
    items: Array.from(app.querySelectorAll('#submitted-values li')).map((item) => item.textContent.trim()),
  };
}

export function invalidHidesSubmitted() {
  const app = mount();
  fill(app, { name: 'Ada', email: 'ada@example.com', password: 'correct horse' });
  submit(app);
  fill(app, { email: 'nope' });
  submit(app);
  const section = app.querySelector('#submitted');
  return Boolean(section && section.hidden);
}
