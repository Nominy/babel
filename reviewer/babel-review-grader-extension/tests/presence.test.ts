import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { publishPresence } from '../src/presence';

test('the content script marks the page with its ID and version for Babel Workflow Helper', () => {
  const { window } = new JSDOM('<!doctype html><body></body>', { url: 'https://dashboard.babel.audio/projects' });
  const root = window.document.documentElement;
  publishPresence(root, { id: 'reviewgraderid', getManifest: () => ({ manifest_version: 3, name: 'Babel Review Grader', version: '0.1.6' }) });
  assert.equal(root.getAttribute('data-babel-review-grader-extension-id'), 'reviewgraderid');
  assert.equal(root.getAttribute('data-babel-review-grader-version'), '0.1.6');
  window.close();
});

test('without an extension runtime the page is left untouched', () => {
  const { window } = new JSDOM('<!doctype html><body></body>');
  const root = window.document.documentElement;
  publishPresence(root, undefined);
  assert.equal(root.hasAttribute('data-babel-review-grader-extension-id'), false);
  assert.equal(root.hasAttribute('data-babel-review-grader-version'), false);
  window.close();
});
