// Runs the shared course runtime against a minimal DOM and checks lesson-hash routing.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const runtime = await readFile(new URL('../js/tiered-course.js', import.meta.url), 'utf8');
const page = await readFile(new URL('../courses/pathway-lighting-02-production-flow.html', import.meta.url), 'utf8');
const courseData = page.match(/<script type="application\/json" id="courseData">([\s\S]*?)<\/script>/)[1];

const makeElement = () => ({ setAttribute() {}, style: {}, children: [], textContent: '', innerHTML: '', addEventListener() {}, appendChild(child) { this.children.push(child); } });
const elements = { courseData: { textContent: courseData } };
const listeners = {};
const window = {
  location: { hash: '#lesson-1.2' },
  history: { replaceState(state, title, hash) { window.location.hash = hash; } },
  scrollTo() {},
  addEventListener(type, listener) { listeners[type] = listener; }
};
const document = { title: '', createElement: makeElement, getElementById: (id) => (elements[id] ||= makeElement()) };
vm.runInNewContext(runtime, { window, document });

const shown = () => elements.progtext.textContent;
assert.match(shown(), /^Lesson 2 of /, 'a lesson link opened directly should show that lesson');
window.location.hash = '#lesson-1.4';
listeners.hashchange?.();
assert.match(shown(), /^Lesson 4 of /, 'a lesson link followed on the same page should show that lesson');
window.location.hash = '#main';
listeners.hashchange?.();
assert.match(shown(), /^Lesson 4 of /, 'a fragment that is not a lesson must not reset the course');
console.log('Tiered-course routing test passed.');
