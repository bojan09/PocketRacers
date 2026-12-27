// The spoken lines: every clip is there, and what is said fits the moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { ANIMAL_WORDS, LINES, SAY, VEHICLE_WORDS } from '../../src/data/voice.js';
import { CLIP_BYTES } from '../../src/data/voicePack.js';
import { CHAT, NOW, SAID, Voice, clipOf, wordFor, wordForAnimal } from '../../src/audio/voice.js';
import { narrate } from '../../src/audio/narrator.js';
import { VEHICLES } from '../../src/data/vehicles.js';
import { ANIMALS } from '../../src/data/animals.js';

const PACK = new URL('../../assets/voice/voice.bin', import.meta.url);

test('one clip per line, filling the pack exactly', () => {
  assert.equal(CLIP_BYTES.length, LINES.length, 'lines changed: run tools/voice.py');
  assert.equal(statSync(PACK).size, CLIP_BYTES.reduce((a, b) => a + b));
  let end = 0;
  for (const line of LINES) {
    const [from, to] = clipOf(line);
    assert.equal(from, end);
    assert.ok(to - from > 2000, `${line} has a clip`);
    end = to;
  }
  assert.equal(clipOf('Never recorded'), null);
});

test('every vehicle and every animal has a word', () => {
  for (const v of VEHICLES) assert.ok(LINES.includes(wordFor(v)), v.id);
  for (const a of ANIMALS) assert.ok(LINES.includes(wordForAnimal(a.id)), a.id);
  // No word is left over from something that is gone.
  const families = new Set([...VEHICLES.flatMap((v) => [v.id, v.family]), 'patrol', 'mercy', 'hooky', 'scoop']);
  for (const k of Object.keys(VEHICLE_WORDS)) assert.ok(families.has(k), k);
  assert.ok(Object.keys(ANIMAL_WORDS).length >= 20);
});

/** A Voice on a clock of its own, with playing written down instead. */
function talker() {
  const audio = { ctx: { currentTime: 0 }, hush() {} };
  const v = new Voice(audio);
  v.on = true;
  v.heard = [];
  v.play = (line) => {
    v.heard.push(line);
    v.now = {};
    v.until = audio.ctx.currentTime + 1;
  };
  return { v, at: (t) => (audio.ctx.currentTime = t) };
}

test('one voice at a time: chat waits for quiet, news waits its turn, now cuts in', () => {
  const { v, at } = talker();
  assert.equal(v.say('crash', CHAT), false, 'quiet at the very start');
  at(10);
  assert.ok(v.say('crash', CHAT));
  assert.equal(v.say('jump', CHAT), false);
  assert.ok(v.say('stamp', SAID));
  assert.equal(v.heard.length, 1);
  assert.equal(v.queued, SAY.stamp[0]);
  assert.ok(v.say('three', NOW));
  assert.equal(v.heard.at(-1), 'Three!');
  at(30);
  assert.ok(v.say('jump', CHAT));
  v.on = false;
  assert.equal(v.say('go', NOW), false);
});

test('no line twice in a row where there is a choice', () => {
  const { v, at } = talker();
  for (let i = 0; i < 40; i++) {
    at(i * 20);
    v.say('done', NOW);
    if (i) assert.notEqual(v.heard[i], v.heard[i - 1]);
  }
  assert.equal(new Set(v.heard).size, SAY.done.length);
});

test('the race is counted down, and a found animal gets its name', () => {
  const { v, at } = talker();
  for (const n of [3, 2, 1, 0]) narrate(v, { type: 'countdown', n });
  assert.deepEqual(v.heard, ['Three!', 'Two!', 'One!', 'Go!']);
  at(20);
  narrate(v, { type: 'animal', id: 'island-pig', first: true });
  assert.equal(v.heard.at(-1), ANIMAL_WORDS.pig);
  at(40);
  assert.equal(!!narrate(v, { type: 'animal', id: 'pig', first: false }), false);
  assert.equal(!!narrate(v, { type: 'score', kind: 'jump', airTime: 0.3 }), false);
  assert.ok(narrate(v, { type: 'score', kind: 'jump', airTime: 1.4 }));
});
