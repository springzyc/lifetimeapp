/** Slow original ambient score. No recordings, external downloads or per-frame audio work. */
export const CHORD_SECONDS = 8;
export const AMBIENT_CHORDS = [
  [48, 55, 59, 64],
  [45, 52, 55, 60],
  [41, 48, 55, 60],
  [43, 50, 55, 62],
  [48, 55, 62, 64],
  [45, 52, 59, 64],
  [41, 48, 52, 59],
  [43, 50, 57, 62],
] as const;
const MELODIES = [
  [76, 79],
  [72, 76],
  [72, 79],
  [74, 79],
  [79, 76],
  [76, 71],
  [72, 76],
  [74, 72],
];
export const midiFrequency = (note: number) => 440 * 2 ** ((note - 69) / 12);
export const clampVolume = (value: number) =>
  Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0.3;

export function createAmbientGraph(context: BaseAudioContext, volume: number) {
  const input = context.createGain(),
    master = context.createGain();
  const dry = context.createGain(),
    wet = context.createGain(),
    reverb = context.createConvolver();
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 2500;
  filter.Q.value = 0.3;
  dry.gain.value = 0.82;
  wet.gain.value = 0.32;
  master.gain.value = clampVolume(volume);
  const length = Math.floor(context.sampleRate * 2.6),
    impulse = context.createBuffer(2, length, context.sampleRate);
  let seed = 8047;
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel);
    let previous = 0;
    for (let i = 0; i < length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      previous = previous * 0.45 + ((seed / 4294967296) * 2 - 1) * 0.55;
      data[i] = previous * (1 - i / length) ** 3;
    }
  }
  reverb.buffer = impulse;
  input.connect(filter);
  filter.connect(dry);
  filter.connect(reverb);
  dry.connect(master);
  reverb.connect(wet);
  wet.connect(master);
  master.connect(context.destination);
  return {
    input,
    master,
    dispose: () => {
      for (const node of [input, master, dry, wet, reverb, filter])
        node.disconnect();
    },
  };
}

export interface AmbientVoice {
  stop: (time: number) => void;
}

export function scheduleAmbientChord(
  context: BaseAudioContext,
  destination: AudioNode,
  time: number,
  index: number,
  register?: (voice: AmbientVoice) => () => void,
) {
  const voice = (
    note: number,
    start: number,
    duration: number,
    gain: number,
    pan: number,
    bell: boolean,
  ) => {
    const envelope = context.createGain(),
      panner = context.createStereoPanner();
    panner.pan.value = pan;
    const oscillators = [
      context.createOscillator(),
      context.createOscillator(),
    ];
    const secondary = context.createGain();
    secondary.gain.value = bell ? 0.16 : 0.55;
    oscillators[0].type = "sine";
    oscillators[1].type = "sine";
    oscillators[0].frequency.value = midiFrequency(note);
    oscillators[1].frequency.value = midiFrequency(note) * (bell ? 2 : 1);
    if (!bell) {
      oscillators[0].detune.value = -3;
      oscillators[1].detune.value = 3;
    }
    envelope.gain.setValueAtTime(0, start);
    if (bell) {
      envelope.gain.linearRampToValueAtTime(gain, start + 0.025);
      envelope.gain.exponentialRampToValueAtTime(0.00001, start + duration);
    } else {
      envelope.gain.linearRampToValueAtTime(gain, start + 1.8);
      envelope.gain.linearRampToValueAtTime(gain * 0.75, start + 6);
      envelope.gain.linearRampToValueAtTime(0, start + duration);
    }
    oscillators[0].connect(envelope);
    oscillators[1].connect(secondary);
    secondary.connect(envelope);
    envelope.connect(panner);
    panner.connect(destination);
    let ended = 0;
    const unregister = register?.({
      stop: (stopTime) => {
        for (const oscillator of oscillators) {
          try {
            oscillator.stop(stopTime);
          } catch {}
        }
      },
    });
    const cleanup = () => {
      if (++ended !== oscillators.length) return;
      for (const oscillator of oscillators) oscillator.disconnect();
      secondary.disconnect();
      envelope.disconnect();
      panner.disconnect();
      unregister?.();
    };
    for (const oscillator of oscillators) {
      oscillator.onended = cleanup;
      oscillator.start(start);
      oscillator.stop(start + duration + 0.03);
    }
  };
  const chordIndex = index % AMBIENT_CHORDS.length;
  AMBIENT_CHORDS[chordIndex].forEach((note, i) =>
    voice(note, time, 10.5, 0.035, (i - 1.5) * 0.25, false),
  );
  MELODIES[chordIndex].forEach((note, i) =>
    voice(note, time + 1.2 + i * 3.6, 3.4, 0.065, i ? 0.3 : -0.3, true),
  );
}
