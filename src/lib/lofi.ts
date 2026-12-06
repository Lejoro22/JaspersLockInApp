// Lo-Fi-Generator: erzeugt die Hintergrundmusik live im Browser (Web Audio API).
// Keine Audiodateien, keine Lizenzfragen, funktioniert offline – die Musik wird aus
// Akkorden, einem weichen E-Piano, Bass, Drums und Vinyl-Knistern berechnet.
import { useSyncExternalStore } from 'react';

// ---------- Musik-Theorie (reine Daten, testbar) ----------

export const BPM = 72;
/** Länge einer 16tel-Note in Sekunden */
export const STEP_SEC = 60 / BPM / 4;
/** Swing: jede zweite 16tel kommt etwas später → "schlurfender" Lo-Fi-Groove */
const SWING = 0.2;

/** MIDI-Notennummer → Frequenz in Hz (69 = Kammerton a' = 440 Hz) */
export const midiToHz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export interface Chord {
  /** Basston (tief, eine Oktave unter dem Akkord) */
  bass: number;
  /** Töne des Akkords (MIDI) */
  notes: number[];
}

// Zwei Akkordfolgen mit 7er-Akkorden – das ist der typische weiche Lo-Fi-Klang.
export const PROGRESSIONS: Chord[][] = [
  [
    { bass: 41, notes: [53, 57, 60, 64] }, // Fmaj7
    { bass: 40, notes: [52, 55, 59, 62] }, // Em7
    { bass: 38, notes: [50, 53, 57, 60] }, // Dm7
    { bass: 36, notes: [48, 52, 55, 59] }, // Cmaj7
  ],
  [
    { bass: 45, notes: [57, 60, 64, 67] }, // Am7
    { bass: 38, notes: [50, 53, 57, 60] }, // Dm7
    { bass: 43, notes: [55, 59, 62, 65] }, // G7
    { bass: 36, notes: [48, 52, 55, 59] }, // Cmaj7
  ],
];

/** C-Dur-Pentatonik (c d e g a) in der hohen Lage: klingt über allen Akkorden gut */
export const MELODY_NOTES = [72, 74, 76, 79, 81];

// ---------- Lautstärke (wird im Browser gemerkt) ----------

const VOL_KEY = 'lifeos.lofiVolume';
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

function loadVolume(): number {
  try {
    const v = parseFloat(localStorage.getItem(VOL_KEY) ?? '');
    return Number.isFinite(v) ? clamp01(v) : 0.5;
  } catch {
    return 0.5;
  }
}

/** Regler (linear) → Verstärkung. Quadratisch, weil wir Lautstärke logarithmisch hören. */
const volumeToGain = (v: number) => v * v * 0.9;

// ---------- Klangerzeugung ----------

/** Rauschen als Puffer (für Snare, Hi-Hat) */
function noiseBuffer(ctx: AudioContext, seconds: number) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

/** Vinyl-Knistern: leises Rauschen + vereinzelte "Klicks" */
function crackleBuffer(ctx: AudioContext, seconds: number) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * 0.03;
    if (Math.random() < 0.0004) data[i] += (Math.random() * 2 - 1) * (0.4 + Math.random() * 0.6);
  }
  return buf;
}

/** Künstlicher Hall: Rauschen, das exponentiell leiser wird */
function reverbImpulse(ctx: AudioContext, seconds: number) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = buf.getChannelData(c);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  }
  return buf;
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

/**
 * Eine Wiedergabe-Sitzung. Jede Sitzung hat ihren eigenen AudioContext – so kann man
 * Stopp und Start schnell hintereinander drücken, ohne dass alte Töne dazwischenfunken.
 */
class Session {
  private ctx = new AudioContext();
  private master = this.ctx.createGain();
  private bus = this.ctx.createGain(); // trockenes Signal (alles Instrumente)
  private reverbSend = this.ctx.createGain();
  private wobble = this.ctx.createGain(); // Tonhöhen-Schwankung wie bei alter Kassette
  private noise = noiseBuffer(this.ctx, 1);
  private timer: ReturnType<typeof setInterval> | undefined;
  private step = 0;
  private bar = 0;
  private nextTime = 0;

  constructor(volume: number) {
    const { ctx } = this;
    this.master.gain.value = 0;

    // Klang "dumpfer" machen: alles über ~3 kHz wird abgeschnitten
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 3200;
    tone.Q.value = 0.6;

    // Sanfter Kompressor, damit nichts übersteuert
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3;

    const reverb = ctx.createConvolver();
    reverb.buffer = reverbImpulse(ctx, 2.4);
    this.reverbSend.gain.value = 0.35;
    this.reverbSend.connect(reverb);
    reverb.connect(tone);

    this.bus.connect(tone);
    tone.connect(comp);
    comp.connect(this.master);
    this.master.connect(ctx.destination);

    // Kassetten-Schwanken: langsame Schwingung (0,35 Hz) auf die Tonhöhe der E-Pianos
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.35;
    this.wobble.gain.value = 7; // Cent
    lfo.connect(this.wobble);
    lfo.start();

    // Vinyl-Knistern als Dauerschleife
    const crackle = ctx.createBufferSource();
    crackle.buffer = crackleBuffer(ctx, 5);
    crackle.loop = true;
    const crackleFilter = ctx.createBiquadFilter();
    crackleFilter.type = 'bandpass';
    crackleFilter.frequency.value = 2500;
    const crackleGain = ctx.createGain();
    crackleGain.gain.value = 0.22;
    crackle.connect(crackleFilter);
    crackleFilter.connect(crackleGain);
    crackleGain.connect(this.master);
    crackle.start();

    void ctx.resume();
    this.setVolume(volume, 1.5); // sanft einblenden
    this.nextTime = ctx.currentTime + 0.15;
    // Vorausplanen: Browser drosseln Timer in Hintergrund-Tabs, daher ein großer Puffer.
    this.timer = setInterval(() => this.tick(), 200);
    this.tick();
  }

  setVolume(volume: number, fadeSec = 0.08) {
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(volumeToGain(volume), t + fadeSec);
  }

  stop() {
    clearInterval(this.timer);
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(0, t + 0.5);
    setTimeout(() => void this.ctx.close(), 700);
  }

  /** Plant alle Noten der nächsten ~1,5 Sekunden ein */
  private tick() {
    while (this.nextTime < this.ctx.currentTime + 1.5) {
      const swing = this.step % 2 === 1 ? STEP_SEC * SWING : 0;
      this.playStep(this.step, this.nextTime + swing);
      this.nextTime += STEP_SEC;
      this.step = (this.step + 1) % 16;
      if (this.step === 0) this.bar++;
    }
  }

  private playStep(step: number, t: number) {
    const prog = PROGRESSIONS[Math.floor(this.bar / 4) % PROGRESSIONS.length];
    const chord = prog[this.bar % 4];

    // Harmonie: Akkord auf der 1, manchmal kurz nachgespielt (Synkope)
    if (step === 0) {
      this.chord(chord, t, 3.4, 0.5);
      this.bassNote(chord.bass, t, 1.2);
    }
    if (step === 10 && Math.random() < 0.6) this.chord(chord, t, 0.9, 0.3);
    if (step === 7 && Math.random() < 0.4) this.bassNote(chord.bass, t, 0.6);
    if (step === 12 && Math.random() < 0.5) this.bassNote(chord.bass + 7, t, 0.5);

    // Drums: Kick auf 1 und der "und" von 3, Snare auf 2 und 4, Hi-Hat auf Achteln
    if (step === 0 || step === 10 || (step === 7 && Math.random() < 0.3)) this.kick(t);
    if (step === 4 || step === 12) this.snare(t);
    if (step % 2 === 0) this.hat(t, step % 4 === 0 ? rand(0.07, 0.11) : rand(0.04, 0.08));
    else if (Math.random() < 0.12) this.hat(t, rand(0.02, 0.04));

    // Melodie: ab und zu ein einzelner zarter Ton
    if (step % 2 === 0 && Math.random() < 0.18) this.pluck(pick(MELODY_NOTES), t + rand(0, 0.03));
  }

  // ---------- Instrumente ----------

  /** Weiches E-Piano (Rhodes-artig): Sinus + Dreieck + kurzer "Glocken"-Anschlag */
  private epiano(midi: number, t: number, dur: number, vel: number) {
    const { ctx } = this;
    const f = midiToHz(midi);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(vel * 0.16, t + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    env.connect(this.bus);
    const send = ctx.createGain();
    send.gain.value = 0.6;
    env.connect(send);
    send.connect(this.reverbSend);

    const parts: [OscillatorType, number, number][] = [
      ['sine', 1, 1],
      ['triangle', 1.003, 0.5],
    ];
    for (const [type, mult, level] of parts) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f * mult;
      const g = ctx.createGain();
      g.gain.value = level;
      o.connect(g);
      g.connect(env);
      this.wobble.connect(o.detune);
      o.start(t);
      o.stop(t + dur + 0.1);
    }
    // Glocken-Anschlag: hoher Oberton, der sofort wieder verklingt
    const bell = ctx.createOscillator();
    bell.type = 'sine';
    bell.frequency.value = f * 4;
    const bellEnv = ctx.createGain();
    bellEnv.gain.setValueAtTime(vel * 0.5, t);
    bellEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    bell.connect(bellEnv);
    bellEnv.connect(env);
    bell.start(t);
    bell.stop(t + 0.25);
  }

  /** Akkord: Töne leicht versetzt anschlagen ("Arpeggio" wie von einer Hand gespielt) */
  private chord(chord: Chord, t: number, dur: number, vel: number) {
    chord.notes.forEach((n, i) => this.epiano(n, t + i * rand(0.008, 0.03), dur, vel * rand(0.85, 1)));
  }

  private pluck(midi: number, t: number) {
    this.epiano(midi, t, 1.6, rand(0.25, 0.4));
  }

  private bassNote(midi: number, t: number, dur: number) {
    const { ctx } = this;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = midiToHz(midi);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.5, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.bus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private kick(t: number) {
    const { ctx } = this;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.8, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g);
    g.connect(this.bus);
    o.start(t);
    o.stop(t + 0.4);
  }

  private snare(t: number) {
    const { ctx } = this;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800;
    bp.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.bus);
    g.connect(this.reverbSend);
    src.start(t, Math.random() * 0.5);
    src.stop(t + 0.25);
  }

  private hat(t: number, vel: number) {
    const { ctx } = this;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vel, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.bus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + 0.07);
  }
}

// ---------- Öffentliche Steuerung (Singleton + React-Hook) ----------

interface LofiState {
  playing: boolean;
  /** 0–1 */
  volume: number;
}

let state: LofiState = { playing: false, volume: loadVolume() };
let session: Session | null = null;
const listeners = new Set<() => void>();

function set(next: Partial<LofiState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export const lofi = {
  /** Muss durch eine Nutzeraktion (Klick, Taste) ausgelöst werden – sonst blockt der Browser den Ton */
  start() {
    if (session || typeof AudioContext === 'undefined') return;
    session = new Session(state.volume);
    set({ playing: true });
  },
  stop() {
    if (!session) return;
    session.stop();
    session = null;
    set({ playing: false });
  },
  toggle() {
    if (session) lofi.stop();
    else lofi.start();
  },
  setVolume(volume: number) {
    const v = clamp01(volume);
    session?.setVolume(v);
    try {
      localStorage.setItem(VOL_KEY, String(v));
    } catch {
      /* z. B. privater Modus – Lautstärke wird dann nur nicht gemerkt */
    }
    set({ volume: v });
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  getState: () => state,
};

export function useLofi() {
  return useSyncExternalStore(lofi.subscribe, lofi.getState);
}
