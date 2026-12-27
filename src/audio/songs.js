// The music, written as data and played live by music.js: no audio files to
// download, and it never repeats exactly.
//
// A song is a key, a tempo and a set of patterns. Patterns are strings of 16
// steps (one bar): in drum lines each letter is a hit (x loud, o soft); in
// note lines a letter or digit is a step of the scale counted from the chord
// (0 = its root, 2 = its third...), '-' holds the note and '.' is silence.

/** Semitones from the root for each scale. */
export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
};

/**
 * bpm, root (MIDI note), scale, chords (scale steps, one per bar), swing
 * drums   {kick, snare, hat, perc}: patterns
 * bass    {wave, pats}, lead {wave, pats}, arp {wave, pats}, pad {wave}
 * tone    low-pass on the lead (Hz)     echo  0 to 1
 */
export const SONGS = {
  menu: {
    bpm: 98, root: 45, scale: 'dorian', chords: [0, 3, 5, 4], echo: 0.3, tone: 2200,
    drums: { kick: 'x.....x.x.......', snare: '....x.......x...', hat: 'o.o.o.o.o.o.o.oo' },
    bass: { wave: 'triangle', pats: ['0--.0.4.0---..2.', '0--.0.4.2---4...'] },
    arp: { wave: 'triangle', pats: ['0.4.7.4.9.7.4.2.', '0.4.7.9.7.4.2.4.'] },
    pad: { wave: 'sawtooth' },
  },
  drive: {
    bpm: 126, root: 43, scale: 'mixolydian', chords: [0, 0, 6, 3], echo: 0.18, tone: 3000,
    drums: { kick: 'x...x...x...x...', snare: '....x.......x..o', hat: '..x...x...x...x.', perc: 'o..o..o...o.o...' },
    bass: { wave: 'sawtooth', pats: ['0.00.0.00.0.4.6.', '0.00.0.02.2.4.4.'] },
    lead: { wave: 'square', pats: ['................', '7--6--4-2--4----', '................', '4--6--7-9--7----'] },
    arp: { wave: 'triangle', pats: ['0.2.4.7.4.2.4.7.'] },
  },
  island: {
    bpm: 112, root: 48, scale: 'major', chords: [0, 3, 4, 0], echo: 0.22, tone: 2600, swing: 0.12,
    drums: { kick: 'x..x..x.x..x..x.', snare: '....x..o....x...', hat: 'o.xoo.xoo.xoo.xo', perc: 'x..o..x...x.o...' },
    bass: { wave: 'triangle', pats: ['0..0..4.7..4..2.', '0..0..4.4..2..1.'] },
    lead: { wave: 'steel', pats: ['7.7.9.7.4---....', '4.4.5.4.2---..2.', '7.9.b.9.7---4...', '................'] },
    arp: { wave: 'steel', pats: ['..4...4...4...4.', '..2...4...2...4.'] },
  },
  western: {
    bpm: 118, root: 40, scale: 'minor', chords: [0, 6, 5, 4], echo: 0.34, tone: 1800, swing: 0.1,
    drums: { kick: 'x.....x.x.....x.', snare: '....x.o.....x.oo', hat: 'x.ooxxoox.ooxxoo' },
    bass: { wave: 'triangle', pats: ['0...4...0...4...', '0...4...2...4.5.'] },
    lead: { wave: 'whistle', pats: ['7---9-7-4-------', '................', '7---9-b-9---7---', '4---2-4-0-------'] },
    arp: { wave: 'pluck', pats: ['0.247.420.247.42'] },
  },
  neon: {
    bpm: 128, root: 42, scale: 'minor', chords: [0, 5, 2, 6], echo: 0.3, tone: 3600,
    drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...xo' },
    bass: { wave: 'sawtooth', pats: ['..00..00..00..00'] },
    lead: { wave: 'sawtooth', pats: ['4---7---9---7-4-', '2---4-------....', '4---7---b---9-7-', '9---7-------....'] },
    arp: { wave: 'square', pats: ['0479b974', '0479b479'] },
    pad: { wave: 'sawtooth' },
  },
  alpine: {
    bpm: 120, root: 43, scale: 'lydian', chords: [0, 1, 5, 4], echo: 0.3, tone: 2400,
    drums: { kick: 'x.....x...x.....', snare: '....x.......x...', hat: 'o.o.o.o.o.o.o.o.' },
    bass: { wave: 'triangle', pats: ['0---0-4-7---4---'] },
    lead: { wave: 'flute', pats: ['7-----9-b---9---', '7---4-------....', '9-----7-4---7---', '................'] },
    arp: { wave: 'pluck', pats: ['0.4.7.b.9.7.4.7.', '0.4.7.9.7.4.2.4.'] },
    pad: { wave: 'triangle' },
  },
  ice: {
    bpm: 132, root: 41, scale: 'minor', chords: [0, 2, 5, 6], echo: 0.42, tone: 4200,
    drums: { kick: 'x...x...x...x...', snare: '........x.......', hat: '..o.o.o...o.o.oo' },
    bass: { wave: 'triangle', pats: ['0-0-..0-0-0-..4-'] },
    lead: { wave: 'bell', pats: ['b---9---7---....', '....4---7---9---', '................', '7---9---b---e---'] },
    arp: { wave: 'bell', pats: ['0.4.9.7.b.7.9.4.'] },
    pad: { wave: 'triangle' },
  },
  industrial: {
    bpm: 124, root: 38, scale: 'phrygian', chords: [0, 0, 1, 0], echo: 0.14, tone: 1700,
    drums: { kick: 'x..x..x.x..x..x.', snare: '....x..x....x...', hat: 'xoxoxoxoxoxoxoxo', perc: 'x.....x..x....x.' },
    bass: { wave: 'square', pats: ['0.0..0.00.0..1.0', '0.0..0.00.3..1.0'] },
    lead: { wave: 'sawtooth', pats: ['................', '7-7-..7-8---7---', '................', '4-4-..4-5-4-1---'] },
  },
  retro: {
    bpm: 140, root: 48, scale: 'major', chords: [0, 5, 3, 4], echo: 0.1, tone: 9000,
    drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' },
    bass: { wave: 'square', pats: ['0.7.0.7.0.7.0.7.', '0.4.0.4.0.4.2.4.'] },
    lead: { wave: 'square', pats: ['7.9.b.e.b.9.7.4.', '9---7---4---....', '7.7.9.9.b---9.7.', '4.2.4.7.4---....'] },
    arp: { wave: 'square', pats: ['0479', '0247'] },
  },
  volcano: {
    bpm: 134, root: 38, scale: 'harmonic', chords: [0, 0, 5, 4], echo: 0.2, tone: 2000,
    drums: { kick: 'x..x..x.x..xx...', snare: '....x.......x.oo', hat: 'x...x...x...x...', perc: 'xooxooxoxooxooxo' },
    bass: { wave: 'sawtooth', pats: ['0..0..0.0..00.6.', '0..0..0.4..32.1.'] },
    lead: { wave: 'sawtooth', pats: ['7---....8---7---', '................', '9---8---7---6---', '7-------....7-8-'] },
    pad: { wave: 'sawtooth' },
  },
  cyber: {
    bpm: 144, root: 41, scale: 'phrygian', chords: [0, 5, 1, 0], echo: 0.26, tone: 3000,
    drums: { kick: 'x.....x..x......', snare: '....x..o.o..x...', hat: 'x.xox.xox.xox.xx' },
    bass: { wave: 'sawtooth', pats: ['0-----0--0----1-', '0-----0--4--1---'] },
    lead: { wave: 'square', pats: ['................', '7..7..8..7..4...', '................', 'b..9..8..7......'] },
    arp: { wave: 'sawtooth', pats: ['0.7.4.7.9.7.4.7.'] },
    pad: { wave: 'sawtooth' },
  },
  haunt: {
    bpm: 122, root: 40, scale: 'harmonic', chords: [0, 0, 5, 4], echo: 0.4, tone: 2400, swing: 0.08,
    drums: { kick: 'x..o..x.x..o....', snare: '....x.......x.oo', hat: '..x...x...x...x.', perc: 'o.....o..o......' },
    bass: { wave: 'triangle', pats: ['0--.0.6.7--.4.2.', '0--.0.6.4--.2.6.'] },
    lead: { wave: 'whistle', pats: ['7---8-7-6---7---', '4-------....4.6.', '9---8-7-6---4---', '................'] },
    arp: { wave: 'pluck', pats: ['0.4.7.4.0.4.8.4.', '0.4.7.4.6.4.2.4.'] },
    pad: { wave: 'sawtooth' },
  },
  sleigh: {
    bpm: 136, root: 43, scale: 'major', chords: [0, 3, 4, 0], echo: 0.3, tone: 3800, swing: 0.1,
    drums: { kick: 'x.......x.......', snare: '....x.......x...', hat: 'x.o.x.o.x.o.x.oo', perc: '..o...o...o...o.' },
    bass: { wave: 'triangle', pats: ['0...4...0...4...', '0...4...2...1...'] },
    lead: { wave: 'bell', pats: ['4.4.4---7.9.7---', '9.7.4.2.4-------', '7.7.7---9.b.9---', '................'] },
    arp: { wave: 'pluck', pats: ['0.2.4.2.0.2.4.2.', '..4...7...4...2.'] },
  },
  lullaby: {
    bpm: 62, root: 48, scale: 'major', chords: [0, 3, 0, 4], echo: 0.45, tone: 1700, calm: true,
    drums: { kick: '................', snare: '................', hat: '................' },
    bass: { wave: 'triangle', pats: ['0-------4-------'] },
    lead: { wave: 'bell', pats: ['4---2---0-------', '4-5-4---2-------', '7---4---2---4---', '2-------........'] },
    arp: { wave: 'bell', pats: ['0...4...7...4...', '0...4...2...4...'] },
    pad: { wave: 'triangle' },
  },
  space: {
    bpm: 108, root: 41, scale: 'lydian', chords: [0, 4, 1, 5], echo: 0.5, tone: 2600,
    drums: { kick: 'x.......x..x....', snare: '........o.......', hat: '....o.......o.o.' },
    bass: { wave: 'triangle', pats: ['0-------0---4---'] },
    lead: { wave: 'flute', pats: ['b-------9---7---', '4-----------....', '7-------b---e---', '9-----------....'] },
    arp: { wave: 'triangle', pats: ['0.4.7.b.7.4.9.7.', '0.4.9.b.9.4.7.4.'] },
    pad: { wave: 'triangle' },
  },
};

/** Step of a pattern: number of scale steps, '-' or null. */
export function stepOf(pattern, i) {
  const c = pattern[i % pattern.length];
  return c === '.' ? null : c === '-' ? '-' : parseInt(c, 36);
}

/** MIDI note for a scale step above the song's root. */
export function noteOf(song, step) {
  const s = SCALES[song.scale];
  return song.root + 12 * Math.floor(step / s.length) + s[step % s.length];
}

export const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
