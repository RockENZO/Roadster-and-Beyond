// Keyboard input rules, run in Node with a stand-in for the browser's event target.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Input } from '../src/input.js';

let listeners;
globalThis.addEventListener = (type, fn) => { (listeners[type] ??= []).push(fn); };
function send(type, code, extra = {}) {
  const e = { code, key: code, repeat: false, metaKey: false, ctrlKey: false, prevented: false, preventDefault() { this.prevented = true; }, ...extra };
  for (const fn of listeners[type] ?? []) fn(e);
  return e;
}
const settle = (input) => { for (let i = 0; i < 60; i++) input.update(1 / 60); return input.s; };

beforeEach(() => { listeners = {}; });

test('held keys drive and released keys stop', () => {
  const input = new Input();
  send('keydown', 'KeyW'); send('keydown', 'KeyD');
  assert.deepEqual([settle(input).throttle, input.s.steer], [1, 1]);
  send('keyup', 'KeyW'); send('keyup', 'KeyD');
  assert.deepEqual([settle(input).throttle, input.s.steer], [0, 0]);
});

test('Cmd+A and Ctrl+S are browser shortcuts, not steering or braking', () => {
  const input = new Input();
  // macOS: no keyup arrives for the A released under Cmd.
  send('keydown', 'MetaLeft', { key: 'Meta', metaKey: true });
  send('keydown', 'KeyA', { metaKey: true });
  send('keyup', 'MetaLeft', { key: 'Meta' });
  send('keydown', 'KeyS', { ctrlKey: true });
  assert.deepEqual([settle(input).steer, input.s.brake], [0, 0]);
  assert.equal(send('keydown', 'ArrowLeft', { metaKey: true }).prevented, false);
});

test('a key released while Cmd is down does not stay held', () => {
  const input = new Input();
  send('keydown', 'KeyW');
  send('keydown', 'MetaLeft', { key: 'Meta', metaKey: true });
  send('keyup', 'MetaLeft', { key: 'Meta' }); // the W keyup was swallowed by macOS
  assert.equal(settle(input).throttle, 0);
});

test('Shift still boosts together with a driving key', () => {
  const input = new Input();
  send('keydown', 'ShiftLeft', { key: 'Shift', shiftKey: true });
  send('keydown', 'KeyW', { shiftKey: true });
  assert.deepEqual([settle(input).throttle, input.s.boost], [1, true]);
});
