// One recording every three keys. The keys in between reuse the nearest one,
// shifted by a semitone, which is too little to hear.
const files = import.meta.glob<string>('./samples/*.mp3', {
  eager: true,
  query: '?url',
  import: 'default',
});

const SAMPLE_SEMITONES: Record<string, number> = { C: 0, Ds: 3, Fs: 6, A: 9 };
const FADE_OUT = 0.08;
// The recordings are quiet: the loudest one peaks near 0.37.
const VOLUME = 2;

const samples = new Map<number, AudioBuffer>();
let context: AudioContext | undefined;
let playing: GainNode | undefined;

function sampleKey(path: string): number {
  const [, name, octave] = /\/([A-G]s?)(\d)\.mp3$/.exec(path)!;
  return 12 * (Number(octave) + 1) + SAMPLE_SEMITONES[name!]!;
}

/** Loads every recording. Rejects if any of them fails. */
export async function loadPiano(): Promise<void> {
  // An offline context can decode before the user's first click; a live one
  // would be blocked by the browser's autoplay rules.
  const decoder = new OfflineAudioContext(2, 1, 44100);
  await Promise.all(
    Object.entries(files).map(async ([path, url]) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${url}: ${response.status}`);
      samples.set(sampleKey(path), await decoder.decodeAudioData(await response.arrayBuffer()));
    }),
  );
}

/** Plays a key, fading out the previous one. Silent if it hasn't loaded yet. */
export function playKey(key: number): void {
  const nearest = [key, key - 1, key + 1].find((k) => samples.has(k));
  if (nearest === undefined) return;

  context ??= new AudioContext({ latencyHint: 'interactive' });
  if (context.state !== 'running') void context.resume();

  const now = context.currentTime;
  if (playing) {
    playing.gain.setValueAtTime(VOLUME, now);
    playing.gain.linearRampToValueAtTime(0, now + FADE_OUT);
  }

  const source = context.createBufferSource();
  source.buffer = samples.get(nearest)!;
  source.playbackRate.value = 2 ** ((key - nearest) / 12);
  playing = context.createGain();
  playing.gain.value = VOLUME;
  source.connect(playing).connect(context.destination);
  source.start();
}
