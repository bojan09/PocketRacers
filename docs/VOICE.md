# The voice

The game speaks to children who can't read yet. The voice is computer
generated: [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), voice
`af_heart`, model and voices under the Apache 2.0 licence. The clips are made
once, ahead of time, and shipped with the game. Nothing is sent anywhere and
nothing is generated while playing.

- `src/data/voice.js`: every line, by occasion, vehicle and animal
- `tools/voice.py`: turns the lines into `assets/voice/voice.bin` and
  `src/data/voicePack.js` (how to run it is at the top of the file)
- `src/audio/voice.js`, `src/audio/narrator.js`: when and how a line is played

After changing a line, run the tool again; a unit test fails until then.
The voice speaks for players with Little Driver on. Its volume is in the
settings under Sound.
