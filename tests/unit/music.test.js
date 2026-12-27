// Music and ambience are data: every song is playable, and every world has
// its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SCALES, SONGS, stepOf, noteOf, hz } from '../../src/audio/songs.js';
import { AMBIENCES } from '../../src/audio/ambience.js';
import { WORLDS } from '../../src/data/worlds/index.js';

test('every world has its own song and ambience', () => {
  const songs = new Set(WORLDS.map((w) => w.music));
  assert.equal(songs.size, WORLDS.length, 'no song is used twice');
  for (const w of WORLDS) {
    assert.ok(SONGS[w.music], `${w.id}: song ${w.music}`);
    assert.ok(AMBIENCES[w.ambience], `${w.id}: ambience ${w.ambience}`);
  }
});

test('songs: patterns are whole bars, notes are in range', () => {
  for (const [id, s] of Object.entries(SONGS)) {
    assert.ok(SCALES[s.scale], `${id} scale`);
    assert.ok(s.bpm >= 60 && s.bpm <= 190, `${id} tempo`);
    assert.ok(s.chords.length >= 2, `${id} chords`);
    for (const [name, p] of Object.entries(s.drums)) {
      assert.equal(16 % p.length, 0, `${id} ${name}: ${p.length} steps`);
      assert.match(p, /^[xo.]+$/, `${id} ${name}`);
    }
    for (const part of ['bass', 'lead', 'arp']) {
      for (const p of s[part]?.pats || []) {
        assert.equal(16 % p.length, 0, `${id} ${part}: ${p.length} steps`);
        for (let i = 0; i < 16; i++) {
          const step = stepOf(p, i);
          if (typeof step !== 'number') continue; // held or silent
          for (const chord of s.chords) {
            const f = hz(noteOf(s, chord + step));
            assert.ok(f > 25 && f < 6000, `${id} ${part}: ${f} Hz`);
          }
        }
      }
    }
  }
});
