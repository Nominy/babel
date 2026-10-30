import { cancelHelperGrade } from './helper-client';
import { createComponent as c, themeRoot } from '@nominy/babel-extension-frontend';
import { registerDomLifecycle, GRADE_CATEGORIES } from '@nominy/babel-babel-runtime';
import { getSnapshot, requestHelper, sameSnapshot, validateResult } from './helper-client';
import { registerReviewAddon } from './review-addon';
import { applyGrades, getWritableForm } from './form';
import type { Grade, GradingResult, Snapshot } from './types';

const ACCENT = '#0f766e';
let dialog: HTMLDialogElement | null = null;
let activeRequest = '';
let revision = 0;
let route = window.location.href;
let busy = false;
let result: GradingResult | null = null;
let snapshot: Snapshot | null = null;
let status: HTMLElement;
let cards: HTMLElement;
let progress: HTMLElement;
let generate: HTMLButtonElement;
let apply: HTMLButtonElement;
const checkReviewAddon = registerReviewAddon();

function message(text: string, error = false) {
  status.textContent = text;
  status.dataset.tone = error ? 'danger' : '';
  status.style.color = error ? 'var(--bui-danger)' : '';
}
function setBusy(value: boolean) {
  busy = value; progress.hidden = !value;
  generate.disabled = value; apply.disabled = value || !result;
  for (const select of cards.querySelectorAll<HTMLSelectElement>('select')) select.disabled = value;
}
function cancel() {
  revision++;
  if (activeRequest) cancelHelperGrade(activeRequest);
  activeRequest = '';
  busy = false;
}
function close() { cancel(); dialog?.close(); dialog?.remove(); dialog = null; }

function renderGrades(grades: Grade[]) {
  cards.replaceChildren();
  for (const category of GRADE_CATEGORIES) {
    const grade = grades.find(item => item.category === category)!;
    const card = c('card');
    const label = c('label', { text: category });
    const select = c('select', { attrs: { 'aria-label': `${category} grade` } }) as HTMLSelectElement;
    for (const [value, text] of [['1', '1 · Few or no issues'], ['2', '2 · Repeated issues'], ['3', '3 · Systemic issues']]) {
      const option = document.createElement('option'); option.value = value; option.textContent = text; select.append(option);
    }
    select.value = String(grade.score);
    select.addEventListener('change', () => { grade.score = Number(select.value) as 1 | 2 | 3; });
    label.append(select);
    card.append(label, c('hint', { text: grade.note }));
    if (grade.evidence?.samples?.length) {
      const details = c('details');
      details.append(c('summary', { text: `Examples · ${grade.evidence.count} correction${grade.evidence.count === 1 ? '' : 's'}` }));
      for (const sample of grade.evidence.samples) {
        const evidence = c('body');
        evidence.append(c('hint', { text: sample.note }));
        if (sample.before !== undefined) evidence.append(c('diff-text', { text: `Original: ${sample.before}` }));
        if (sample.after !== undefined) evidence.append(c('diff-text', { text: `Reviewed: ${sample.after}` }));
        details.append(evidence);
      }
      card.append(details);
    }
    cards.append(card);
  }
}

async function generateGrades() {
  if (busy) return;
  const currentRevision = ++revision;
  const currentRoute = window.location.href;
  result = null; snapshot = null; cards.replaceChildren(); setBusy(true);
  message('Reading transcripts…');
  try {
    await requestHelper('ping');
    const captured = await getSnapshot();
    if (revision !== currentRevision || window.location.href !== currentRoute || !dialog?.open) return;
    snapshot = captured;
    message('Grading…');
    activeRequest = crypto.randomUUID();
    const response = await requestHelper('grade', { reviewActionId: captured.reviewActionId, original: captured.original, current: captured.current }, activeRequest);
    if (revision !== currentRevision || window.location.href !== currentRoute || !dialog?.open) return;
    if (!response?.ok) throw new Error(response?.error || 'No grades came back. Try again.');
    validateResult(response.result, captured);
    const live = await getSnapshot();
    if (revision !== currentRevision || window.location.href !== currentRoute || !dialog?.open) return;
    if (!sameSnapshot(captured, live)) throw new Error('The transcript changed. Generate grades again.');
    result = response.result;
    renderGrades(result!.grades);
    message('Check the grades. Adjust any before applying.');
    generate.textContent = 'Regenerate';
  } catch (error) {
    if (revision === currentRevision && dialog?.open) message(error instanceof Error ? error.message : String(error), true);
  } finally {
    if (revision === currentRevision && dialog?.open) { activeRequest = ''; setBusy(false); }
  }
}

async function applyResult() {
  if (busy || !result || !snapshot) return;
  const currentRevision = ++revision;
  const expectedSnapshot = snapshot;
  const currentRoute = window.location.href;
  const grades = result.grades.map(({ category, score }) => ({ category, score }));
  setBusy(true); message('Checking the review…');
  try {
    const current = await getSnapshot();
    if (revision !== currentRevision || !dialog?.open) return;
    if (currentRoute !== window.location.href || !sameSnapshot(expectedSnapshot, current)) {
      result = null; snapshot = null; cards.replaceChildren();
      throw new Error('The transcript changed. Generate grades again.');
    }
    await applyGrades(grades, () => revision === currentRevision && window.location.href === currentRoute);
    if (revision !== currentRevision || !dialog?.open) return;
    result = null;
    message('Grades applied. Your notes are untouched. Submit in Babel when ready.');
  } catch (error) {
    if (revision === currentRevision && dialog?.open) message(error instanceof Error ? error.message : String(error), true);
  } finally { if (revision === currentRevision && dialog?.open) setBusy(false); }
}

function open() {
  if (dialog?.open) return;
  dialog = c('dialog', { tag: 'dialog' }) as HTMLDialogElement;
  themeRoot(dialog, ACCENT);
  dialog.id = 'babel-review-grader-dialog';
  dialog.setAttribute('aria-labelledby', 'babel-review-grader-title');
  dialog.style.width = 'min(560px, calc(100vw - 32px))';
  dialog.style.maxHeight = 'calc(100vh - 32px)';
  dialog.style.overflow = 'auto';
  const title = c('title', { text: 'Babel Review Grader', attrs: { id: 'babel-review-grader-title' } });
  const closeButton = c('button', { text: 'Close' }); closeButton.addEventListener('click', close);
  status = c('status', { text: 'Grades compare the original and reviewed transcript. 1 is best.', attrs: { role: 'status', 'aria-live': 'polite' } });
  progress = c('progress', { attrs: { 'data-indeterminate': 'true', 'aria-label': 'Working' }, children: [c('progress-fill')] });
  progress.hidden = true;
  cards = c('stack');
  generate = c('button', { text: 'Generate grades', variant: 'primary' }) as HTMLButtonElement;
  apply = c('button', { text: 'Apply grades', variant: 'primary' }) as HTMLButtonElement;
  generate.addEventListener('click', () => void generateGrades()); apply.addEventListener('click', () => void applyResult());
  apply.disabled = !result;
  if (result && snapshot) {
    const retained = result;
    const actionId = snapshot.reviewActionId;
    const currentRevision = revision;
    apply.disabled = true;
    message('Checking the review…');
    void getSnapshot().then(current => {
      if (revision !== currentRevision || result !== retained || !dialog?.open) return;
      if (current.reviewActionId !== actionId) {
        result = null; snapshot = null;
        message('The review changed. Generate grades again.');
        return;
      }
      renderGrades(retained.grades);
      generate.textContent = 'Regenerate';
      apply.disabled = false;
      message('Check the grades. Adjust any before applying.');
    }).catch(error => {
      if (revision !== currentRevision || result !== retained || !dialog?.open) return;
      result = null; snapshot = null;
      message(error instanceof Error ? error.message : String(error), true);
    });
  }
  dialog.append(c('header', { children: [title, closeButton] }), c('body', { children: [status, progress, cards] }),
    c('footer', { children: [generate, apply] }));
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  document.body.append(dialog); dialog.showModal(); generate.focus();
}

function ensure() {
  checkReviewAddon();
  if (route !== window.location.href) { route = window.location.href; close(); result = null; snapshot = null; }
  const form = getWritableForm();
  if (!form && document.getElementById('wordAccuracy-1')) { result = null; snapshot = null; }
  const existing = document.getElementById('babel-review-grader-button');
  if (!form || !form.getClientRects().length) { existing?.remove(); if (dialog?.open) close(); return; }
  if (existing && form.contains(existing)) return;
  existing?.remove();
  const button = c('button', { text: 'Grade review', variant: 'soft', accent: ACCENT,
    attrs: { id: 'babel-review-grader-button', title: 'Suggest grades for this review' } });
  button.style.margin = '4px 8px'; button.addEventListener('click', open);
  const helper = form.querySelector('#babel-review-magic-button');
  if (helper) helper.after(button); else form.prepend(button);
}

window.addEventListener('hashchange', ensure);
window.addEventListener('popstate', ensure);
window.addEventListener('pagehide', () => { close(); result = null; snapshot = null; });
registerDomLifecycle(ensure);
ensure();
