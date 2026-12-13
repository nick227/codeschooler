import schema from '../data/signup.json';
import { renderForm, readValues } from './renderForm.js';
import { validateForm } from './validators.js';
import { showFieldErrors, renderSummary, renderSubmitted } from './feedback.js';

// Builds the form from the schema and handles submission.
export function mountSignup(app, formSchema = schema) {
  const form = app.querySelector('#signup-form');
  const feedback = app.querySelector('#form-feedback');
  const submitted = app.querySelector('#submitted');
  app.querySelector('h1').textContent = formSchema.title;
  renderForm(form, formSchema);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const values = readValues(form, formSchema);
    const result = validateForm(formSchema, values);
    showFieldErrors(form, formSchema, result.ok ? {} : result.errors);
    renderSummary(feedback, formSchema, result);
    if (result.ok) renderSubmitted(submitted, formSchema, values);
    else submitted.hidden = true;
  });
}

const app = document.getElementById('signup-app');
if (app) mountSignup(app);
