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
    // Milestone 3: read the values, validate them against the schema, then
    // show the field errors and the summary.
    // Milestone 4: on success, also show the submitted values.
  });
}

const app = document.getElementById('signup-app');
if (app) mountSignup(app);
