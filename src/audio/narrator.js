// Which spoken line fits what just happened on the road.

import { CHAT, NOW, SAID, wordForAnimal } from './voice.js';

const COUNT = ['go', 'one', 'two', 'three'];
/** The lines of a rescue job, by what is going on. */
const JOB = { call: '', act: 'Act', ok: 'Ok', fixed: '' };
const BIG_JUMP = 0.9; // seconds in the air

/** Comment on a gameplay event, if there is anything to say. */
export function narrate(voice, e) {
  switch (e.type) {
    case 'countdown':
      return voice.say(COUNT[e.n], NOW);
    case 'super':
      return voice.say('super', SAID);
    case 'animal':
      return !!e.first && voice.speak(wordForAnimal(e.id), SAID);
    case 'job':
      return e.at in JOB && voice.say(e.at === 'fixed' ? 'careOk' : e.job + JOB[e.at], SAID);
    case 'takedown':
      return voice.say('crash', CHAT);
    case 'score':
      return (e.kind === 'trick' || (e.kind === 'jump' && e.airTime > BIG_JUMP)) && voice.say('jump', CHAT);
    default:
      return false;
  }
}
