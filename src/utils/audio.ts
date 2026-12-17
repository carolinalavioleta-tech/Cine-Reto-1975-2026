// Síntesis musical y efectos cinematográficos con Web Audio API (100% libre de derechos de autor)
let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export type FeedbackToneType =
  | 'correct'
  | 'wrong'
  | 'win'
  | 'click'
  | 'clapper'
  | 'flip'
  | 'levelup';

export function playFeedbackTone(type: FeedbackToneType, enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const playNote = (
    freq: number,
    start: number,
    duration: number,
    oscType: OscillatorType = 'sine',
    gainVal = 0.08
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = oscType;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(gainVal, start + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  };

  if (type === 'click') {
    playNote(540, now, 0.055, 'triangle', 0.045);
  } else if (type === 'flip') {
    playNote(380, now, 0.05, 'sine', 0.04);
    playNote(620, now + 0.035, 0.07, 'triangle', 0.045);
  } else if (type === 'clapper') {
    playNote(185, now, 0.045, 'square', 0.075);
    playNote(920, now, 0.03, 'triangle', 0.055);
    playNote(240, now + 0.085, 0.06, 'square', 0.09);
    playNote(1180, now + 0.085, 0.045, 'triangle', 0.06);
  } else if (type === 'correct') {
    playNote(523.25, now, 0.14, 'triangle', 0.075);
    playNote(659.25, now + 0.075, 0.16, 'triangle', 0.075);
    playNote(783.99, now + 0.15, 0.22, 'sine', 0.065);
  } else if (type === 'wrong') {
    playNote(235, now, 0.16, 'sawtooth', 0.035);
    playNote(185, now + 0.09, 0.22, 'sawtooth', 0.035);
  } else if (type === 'win') {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      playNote(freq, now + idx * 0.085, 0.3, 'triangle', 0.08);
    });
  } else if (type === 'levelup') {
    [523.25, 659.25, 783.99, 987.77, 1174.66, 1318.51].forEach((freq, idx) => {
      playNote(freq, now + idx * 0.07, 0.42, 'triangle', 0.085);
    });
  }
}

export function playApplauseClap(enabled: boolean, burst = false) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const triggerSingleClap = (offsetSec: number, gainPeak: number, filterFreq: number) => {
    const start = ctx.currentTime + offsetSec;
    const duration = 0.085;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.28));
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, start);
    filter.Q.setValueAtTime(1.4, start);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(start);
    source.stop(start + duration + 0.01);
  };

  if (burst) {
    [0, 0.06, 0.11, 0.17, 0.22, 0.29, 0.36, 0.44].forEach((t, i) => {
      triggerSingleClap(t, 0.11 - i * 0.006, 1050 + (i % 3) * 280);
    });
  } else {
    triggerSingleClap(0, 0.16, 1200 + Math.random() * 350);
    triggerSingleClap(0.045, 0.1, 1450);
  }
}

export const SOUNDTRACK_DURATION_MS = 12000;
const SOUNDTRACK_DURATION_SEC = SOUNDTRACK_DURATION_MS / 1000;

type NoteStep = [midi: number, sec: number]; // midi === 0 significa silencio

interface MovieThemeSpec {
  wave: OscillatorType;
  bassWave: OscillatorType;
  cutoff: number;
  melodyGain: number;
  bassGain: number;
  melody: NoteStep[];
  bass: NoteStep[];
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Temas principales únicos de 12 segundos asociados al carácter musical de cada película
const MOVIE_MAIN_THEMES: Record<string, MovieThemeSpec> = {
  'cria-cuervos': {
    // Balada pop setentera nostálgica en Mi menor ("Porque te vas" / aire setentero)
    wave: 'triangle',
    bassWave: 'sine',
    cutoff: 2200,
    melodyGain: 0.075,
    bassGain: 0.045,
    melody: [
      [64, 0.35], [67, 0.35], [71, 0.7], [69, 0.35], [67, 0.35], [66, 0.7],
      [64, 0.35], [66, 0.35], [67, 0.7], [66, 0.35], [64, 0.35], [62, 0.7],
      [60, 0.35], [64, 0.35], [67, 0.7], [66, 0.35], [64, 0.35], [62, 0.7],
      [64, 0.5], [67, 0.5], [71, 0.9], [0, 0.3],
    ],
    bass: [
      [40, 1.4], [47, 1.4], [45, 1.4], [43, 1.4],
      [48, 1.4], [45, 1.4], [47, 1.4], [40, 1.4],
    ],
  },
  'la-escopeta-nacional': {
    // Marcha satírica de salón y trompa de montería en Fa mayor
    wave: 'sawtooth',
    bassWave: 'triangle',
    cutoff: 1650,
    melodyGain: 0.055,
    bassGain: 0.05,
    melody: [
      [65, 0.25], [69, 0.25], [72, 0.5], [69, 0.25], [72, 0.25], [77, 0.5],
      [76, 0.25], [74, 0.25], [72, 0.5], [70, 0.25], [69, 0.25], [67, 0.5],
      [65, 0.25], [67, 0.25], [69, 0.25], [70, 0.25], [72, 0.5], [69, 0.5],
      [67, 0.25], [70, 0.25], [69, 0.25], [67, 0.25], [65, 1.0],
    ],
    bass: [
      [41, 0.5], [48, 0.5], [41, 0.5], [48, 0.5],
      [46, 0.5], [53, 0.5], [48, 0.5], [43, 0.5],
    ],
  },
  'el-crimen-de-cuenca': {
    // Cuerda austera y solemne en Re menor de pulso judicial
    wave: 'sawtooth',
    bassWave: 'sine',
    cutoff: 1200,
    melodyGain: 0.05,
    bassGain: 0.055,
    melody: [
      [62, 0.9], [65, 0.45], [64, 0.45], [62, 1.2], [0, 0.2],
      [69, 0.9], [67, 0.45], [65, 0.45], [64, 1.2], [0, 0.2],
      [67, 0.9], [65, 0.45], [64, 0.45], [62, 0.9], [61, 0.45], [62, 1.35],
    ],
    bass: [
      [38, 1.8], [41, 1.8], [43, 1.8], [45, 1.8],
    ],
  },
  'asignatura-pendiente': {
    // Balada urbana de piano íntimo en Do mayor / La menor
    wave: 'sine',
    bassWave: 'triangle',
    cutoff: 2400,
    melodyGain: 0.08,
    bassGain: 0.04,
    melody: [
      [69, 0.6], [72, 0.3], [71, 0.6], [69, 0.3], [67, 0.9], [0, 0.2],
      [65, 0.6], [69, 0.3], [67, 0.6], [64, 0.3], [62, 0.9], [0, 0.2],
      [64, 0.45], [67, 0.45], [72, 0.6], [71, 0.3], [69, 0.9], [67, 0.6],
    ],
    bass: [
      [45, 0.9], [52, 0.9], [48, 0.9], [55, 0.9],
      [41, 0.9], [48, 0.9], [43, 0.9], [50, 0.9],
    ],
  },
  'volver-a-empezar': {
    // Tema lírico en Re mayor inspirado en el Canon clásico y nostalgia atlántica
    wave: 'triangle',
    bassWave: 'sine',
    cutoff: 2600,
    melodyGain: 0.075,
    bassGain: 0.05,
    melody: [
      [78, 0.75], [76, 0.75], [74, 0.75], [73, 0.75],
      [71, 0.75], [69, 0.75], [71, 0.75], [73, 0.75],
      [74, 0.375], [78, 0.375], [76, 0.75], [74, 0.375], [73, 0.375], [71, 0.75],
      [69, 0.375], [71, 0.375], [74, 0.75], [73, 0.75], [74, 1.5],
    ],
    bass: [
      [50, 0.75], [45, 0.75], [47, 0.75], [42, 0.75],
      [43, 0.75], [38, 0.75], [43, 0.75], [45, 0.75],
    ],
  },
  'los-santos-inocentes': {
    // Guitarra española rural y lamento extremeño en Mi frigio
    wave: 'triangle',
    bassWave: 'sine',
    cutoff: 1800,
    melodyGain: 0.075,
    bassGain: 0.045,
    melody: [
      [64, 0.45], [65, 0.45], [69, 0.9], [68, 0.45], [65, 0.45], [64, 0.9],
      [62, 0.45], [64, 0.45], [65, 0.9], [64, 0.45], [62, 0.45], [60, 0.9],
      [59, 0.45], [60, 0.45], [64, 0.9], [65, 0.45], [64, 0.45], [64, 1.2],
    ],
    bass: [
      [40, 0.9], [45, 0.9], [41, 0.9], [40, 0.9],
      [43, 0.9], [41, 0.9], [40, 1.8],
    ],
  },
  'el-viaje-a-ninguna-parte': {
    // Swing de saxofón y jazz melancólico de posguerra
    wave: 'sawtooth',
    bassWave: 'triangle',
    cutoff: 1550,
    melodyGain: 0.05,
    bassGain: 0.05,
    melody: [
      [67, 0.45], [70, 0.25], [74, 0.7], [72, 0.35], [70, 0.35], [67, 0.7],
      [65, 0.45], [67, 0.25], [70, 0.7], [69, 0.35], [65, 0.35], [62, 0.7],
      [63, 0.45], [67, 0.25], [70, 0.5], [74, 0.5], [72, 0.9], [0, 0.3],
    ],
    bass: [
      [43, 0.6], [47, 0.6], [50, 0.6], [45, 0.6],
      [48, 0.6], [51, 0.6], [45, 0.6], [50, 0.6],
    ],
  },
  'mujeres-al-borde': {
    // Mambo pop madrileño luminoso y chispeante de los 80
    wave: 'square',
    bassWave: 'triangle',
    cutoff: 1950,
    melodyGain: 0.042,
    bassGain: 0.055,
    melody: [
      [67, 0.22], [72, 0.22], [76, 0.44], [74, 0.22], [72, 0.22], [71, 0.44],
      [69, 0.22], [72, 0.22], [74, 0.44], [72, 0.22], [69, 0.22], [67, 0.44],
      [65, 0.22], [69, 0.22], [72, 0.44], [71, 0.22], [67, 0.22], [74, 0.44],
      [76, 0.22], [74, 0.22], [72, 0.66], [0, 0.22],
    ],
    bass: [
      [48, 0.44], [55, 0.22], [52, 0.44], [55, 0.22],
      [45, 0.44], [52, 0.22], [43, 0.44], [50, 0.22],
    ],
  },
  'amanece-que-no-es-poco': {
    // Polca alegre de banda municipal manchega
    wave: 'triangle',
    bassWave: 'triangle',
    cutoff: 2300,
    melodyGain: 0.075,
    bassGain: 0.05,
    melody: [
      [72, 0.24], [76, 0.24], [79, 0.24], [76, 0.24], [77, 0.24], [74, 0.24], [72, 0.48],
      [74, 0.24], [77, 0.24], [81, 0.24], [77, 0.24], [79, 0.24], [76, 0.24], [74, 0.48],
      [72, 0.24], [74, 0.24], [76, 0.24], [79, 0.24], [81, 0.48], [79, 0.48],
      [77, 0.24], [76, 0.24], [74, 0.24], [71, 0.24], [72, 0.72],
    ],
    bass: [
      [48, 0.24], [55, 0.24], [52, 0.24], [55, 0.24],
      [43, 0.24], [50, 0.24], [47, 0.24], [50, 0.24],
    ],
  },
  'ay-carmela': {
    // Pasodoble popular agridulce en compás binario teatral
    wave: 'sawtooth',
    bassWave: 'triangle',
    cutoff: 1750,
    melodyGain: 0.052,
    bassGain: 0.052,
    melody: [
      [64, 0.3], [69, 0.3], [71, 0.3], [72, 0.6], [71, 0.3], [69, 0.3], [68, 0.6],
      [64, 0.3], [68, 0.3], [69, 0.3], [71, 0.6], [69, 0.3], [68, 0.3], [64, 0.6],
      [69, 0.3], [72, 0.3], [76, 0.6], [74, 0.3], [72, 0.3], [71, 0.6],
      [69, 0.3], [68, 0.3], [69, 0.9],
    ],
    bass: [
      [45, 0.3], [52, 0.3], [40, 0.3], [47, 0.3],
      [45, 0.3], [52, 0.3], [40, 0.3], [47, 0.3],
    ],
  },
  'belle-epoque': {
    // Vals bucólico de 3/4 de primavera republicana
    wave: 'triangle',
    bassWave: 'sine',
    cutoff: 2450,
    melodyGain: 0.075,
    bassGain: 0.045,
    melody: [
      [72, 0.45], [76, 0.45], [79, 0.45], [81, 0.9], [79, 0.45],
      [76, 0.45], [74, 0.45], [72, 0.45], [74, 0.9], [71, 0.45],
      [72, 0.45], [74, 0.45], [76, 0.45], [79, 0.9], [77, 0.45],
      [76, 0.45], [74, 0.45], [71, 0.45], [72, 1.35],
    ],
    bass: [
      [48, 0.45], [55, 0.45], [55, 0.45],
      [43, 0.45], [50, 0.45], [50, 0.45],
      [41, 0.45], [48, 0.45], [48, 0.45],
      [43, 0.45], [48, 0.9],
    ],
  },
  'el-dia-de-la-bestia': {
    // Riff satánico de órgano y pulso grave navideño madrileño
    wave: 'sawtooth',
    bassWave: 'square',
    cutoff: 1350,
    melodyGain: 0.05,
    bassGain: 0.045,
    melody: [
      [52, 0.25], [52, 0.25], [58, 0.5], [55, 0.25], [52, 0.25], [51, 0.5],
      [52, 0.25], [52, 0.25], [64, 0.5], [63, 0.25], [59, 0.25], [58, 0.5],
      [55, 0.25], [58, 0.25], [59, 0.5], [58, 0.25], [55, 0.25], [52, 0.75],
    ],
    bass: [
      [40, 0.25], [40, 0.25], [40, 0.25], [40, 0.25],
      [46, 0.5], [45, 0.5], [43, 0.5], [40, 0.5],
    ],
  },
  tesis: {
    // Ostinato tenso de piano minimalista en Do menor (Amenábar)
    wave: 'triangle',
    bassWave: 'sawtooth',
    cutoff: 1500,
    melodyGain: 0.07,
    bassGain: 0.04,
    melody: [
      [60, 0.25], [67, 0.25], [63, 0.25], [67, 0.25], [62, 0.25], [67, 0.25], [63, 0.25], [67, 0.25],
      [60, 0.25], [68, 0.25], [63, 0.25], [68, 0.25], [62, 0.25], [67, 0.25], [65, 0.25], [63, 0.25],
      [72, 0.5], [71, 0.5], [68, 0.5], [67, 0.5],
    ],
    bass: [
      [36, 1.0], [38, 1.0], [39, 1.0], [43, 1.0],
    ],
  },
  'todo-sobre-mi-madre': {
    // Melodrama emotivo de cuerda y bolero teatral (Alberto Iglesias)
    wave: 'sine',
    bassWave: 'triangle',
    cutoff: 2100,
    melodyGain: 0.08,
    bassGain: 0.045,
    melody: [
      [69, 0.6], [72, 0.3], [76, 0.9], [74, 0.3], [72, 0.3], [71, 0.9],
      [69, 0.3], [67, 0.3], [65, 0.9], [69, 0.6], [68, 0.9], [0, 0.3],
      [71, 0.6], [74, 0.3], [77, 0.9], [76, 0.3], [74, 0.3], [72, 1.2],
    ],
    bass: [
      [45, 1.2], [50, 1.2], [43, 1.2], [48, 1.2],
      [41, 1.2], [40, 1.2], [45, 1.2],
    ],
  },
  'los-otros': {
    // Caja de música gótica y suspense en mansión cerrada (Re menor)
    wave: 'sine',
    bassWave: 'sawtooth',
    cutoff: 1300,
    melodyGain: 0.075,
    bassGain: 0.035,
    melody: [
      [74, 0.45], [77, 0.45], [76, 0.45], [74, 0.45], [73, 0.9], [69, 0.9],
      [70, 0.45], [74, 0.45], [73, 0.45], [70, 0.45], [69, 1.35], [0, 0.45],
      [74, 0.45], [81, 0.45], [79, 0.45], [77, 0.45], [76, 0.9], [74, 0.9],
    ],
    bass: [
      [38, 1.8], [41, 1.8], [46, 1.8], [45, 1.8],
    ],
  },
  'los-lunes-al-sol': {
    // Acordeón portuario melancólico sobre la ría de Vigo
    wave: 'sawtooth',
    bassWave: 'triangle',
    cutoff: 1600,
    melodyGain: 0.048,
    bassGain: 0.048,
    melody: [
      [64, 0.5], [67, 0.5], [69, 0.75], [67, 0.25], [64, 0.5], [62, 1.0],
      [60, 0.5], [62, 0.5], [64, 0.75], [62, 0.25], [60, 0.5], [59, 1.0],
      [64, 0.5], [69, 0.5], [71, 0.75], [69, 0.25], [67, 0.5], [64, 1.0],
    ],
    bass: [
      [45, 1.0], [43, 1.0], [41, 1.0], [40, 1.0],
    ],
  },
  'mar-adentro': {
    // Tema celta atlántico con ascenso lírico hacia el océano
    wave: 'triangle',
    bassWave: 'sine',
    cutoff: 2400,
    melodyGain: 0.075,
    bassGain: 0.05,
    melody: [
      [62, 0.4], [67, 0.4], [69, 0.8], [71, 0.4], [74, 0.4], [71, 0.8],
      [69, 0.4], [67, 0.4], [66, 0.8], [67, 0.4], [69, 0.4], [62, 0.8],
      [67, 0.4], [71, 0.4], [74, 0.8], [76, 0.4], [79, 0.8], [78, 0.4], [74, 1.2],
    ],
    bass: [
      [43, 1.6], [50, 1.6], [48, 1.6], [43, 1.6],
    ],
  },
  volver: {
    // Tango estilizado de La Mancha en La menor
    wave: 'sawtooth',
    bassWave: 'triangle',
    cutoff: 1700,
    melodyGain: 0.052,
    bassGain: 0.05,
    melody: [
      [69, 0.35], [72, 0.35], [76, 0.7], [75, 0.35], [76, 0.35], [72, 0.7],
      [69, 0.35], [71, 0.35], [72, 0.7], [71, 0.35], [69, 0.35], [68, 0.7],
      [64, 0.35], [68, 0.35], [71, 0.7], [74, 0.35], [72, 0.35], [71, 0.35], [69, 1.05],
    ],
    bass: [
      [45, 0.525], [40, 0.175], [45, 0.35], [52, 0.35],
      [40, 0.525], [47, 0.175], [40, 0.35], [45, 0.35],
    ],
  },
  'el-laberinto-del-fauno': {
    // Nana oscura en 3/4 de cuento gótico (Sol menor)
    wave: 'sine',
    bassWave: 'triangle',
    cutoff: 2000,
    melodyGain: 0.08,
    bassGain: 0.045,
    melody: [
      [67, 0.5], [70, 0.5], [74, 0.5], [75, 1.0], [74, 0.5],
      [72, 0.5], [70, 0.5], [69, 0.5], [70, 1.0], [67, 0.5],
      [66, 0.5], [67, 0.5], [69, 0.5], [70, 1.0], [69, 0.5],
      [67, 1.5], [0, 0.5],
    ],
    bass: [
      [43, 0.5], [50, 0.5], [55, 0.5],
      [48, 0.5], [55, 0.5], [58, 0.5],
      [46, 0.5], [53, 0.5], [57, 0.5],
      [43, 0.5], [50, 1.0],
    ],
  },
  'el-orfanato': {
    // Canción infantil misteriosa y cuerda trágica (Fernando Velázquez)
    wave: 'triangle',
    bassWave: 'sine',
    cutoff: 1900,
    melodyGain: 0.075,
    bassGain: 0.045,
    melody: [
      [71, 0.45], [74, 0.45], [76, 0.9], [74, 0.45], [71, 0.45], [69, 0.9],
      [67, 0.45], [71, 0.45], [74, 0.9], [72, 0.45], [71, 0.45], [69, 0.9],
      [71, 0.45], [74, 0.45], [79, 0.9], [78, 0.45], [76, 0.45], [74, 1.35],
    ],
    bass: [
      [47, 1.8], [43, 1.8], [48, 1.8], [45, 1.8],
    ],
  },
  'celda-211': {
    // Pulso carcelario seco y bajo industrial en Fa# menor
    wave: 'square',
    bassWave: 'sawtooth',
    cutoff: 1100,
    melodyGain: 0.04,
    bassGain: 0.055,
    melody: [
      [54, 0.25], [0, 0.25], [54, 0.25], [57, 0.25], [56, 0.25], [54, 0.25], [52, 0.5],
      [54, 0.25], [0, 0.25], [59, 0.25], [57, 0.25], [56, 0.5], [54, 0.5],
      [61, 0.25], [59, 0.25], [57, 0.25], [56, 0.25], [54, 0.75], [0, 0.25],
    ],
    bass: [
      [42, 0.25], [42, 0.25], [42, 0.25], [42, 0.25],
      [45, 0.25], [45, 0.25], [44, 0.25], [40, 0.25],
    ],
  },
  blancanieves: {
    // Orquesta de cine mudo con giro flamenco español
    wave: 'triangle',
    bassWave: 'triangle',
    cutoff: 2200,
    melodyGain: 0.075,
    bassGain: 0.05,
    melody: [
      [64, 0.25], [65, 0.25], [68, 0.25], [69, 0.25], [71, 0.5], [69, 0.25], [68, 0.25],
      [65, 0.25], [64, 0.25], [65, 0.25], [68, 0.25], [64, 0.75], [0, 0.25],
      [69, 0.25], [71, 0.25], [72, 0.5], [71, 0.25], [69, 0.25], [68, 0.5], [65, 0.25], [64, 0.75],
    ],
    bass: [
      [40, 0.5], [45, 0.5], [41, 0.5], [40, 0.5],
    ],
  },
  'la-isla-minima': {
    // Sintetizador analógico oscuro y neblina de marisma (Julio de la Rosa)
    wave: 'sawtooth',
    bassWave: 'sawtooth',
    cutoff: 950,
    melodyGain: 0.048,
    bassGain: 0.045,
    melody: [
      [57, 0.6], [60, 0.6], [59, 0.6], [57, 0.6], [55, 1.2],
      [57, 0.6], [62, 0.6], [60, 0.6], [59, 0.6], [57, 1.2],
      [64, 0.6], [62, 0.6], [60, 0.6], [59, 0.6], [57, 1.2],
    ],
    bass: [
      [33, 0.3], [33, 0.3], [33, 0.3], [33, 0.3],
      [36, 0.3], [36, 0.3], [35, 0.3], [33, 0.3],
    ],
  },
  'verano-1993': {
    // Arpegio acústico cálido de verano catalán
    wave: 'sine',
    bassWave: 'triangle',
    cutoff: 2600,
    melodyGain: 0.075,
    bassGain: 0.04,
    melody: [
      [67, 0.35], [71, 0.35], [74, 0.35], [79, 0.7], [76, 0.35], [74, 0.7],
      [72, 0.35], [74, 0.35], [76, 0.35], [74, 0.7], [71, 0.35], [67, 0.7],
      [69, 0.35], [71, 0.35], [72, 0.7], [74, 0.35], [71, 0.35], [67, 1.05],
    ],
    bass: [
      [43, 1.4], [48, 1.4], [45, 1.4], [50, 1.4],
    ],
  },
  campeones: {
    // Fanfarria pop alegre y optimista de pabellón
    wave: 'triangle',
    bassWave: 'triangle',
    cutoff: 2500,
    melodyGain: 0.08,
    bassGain: 0.055,
    melody: [
      [67, 0.25], [67, 0.25], [72, 0.5], [76, 0.5], [74, 0.25], [72, 0.25],
      [74, 0.5], [76, 0.25], [79, 0.5], [76, 0.25], [72, 0.5],
      [69, 0.25], [72, 0.25], [74, 0.5], [76, 0.25], [74, 0.25], [72, 0.75], [0, 0.25],
    ],
    bass: [
      [48, 0.5], [48, 0.5], [41, 0.5], [43, 0.5],
      [45, 0.5], [41, 0.5], [43, 0.5], [48, 0.5],
    ],
  },
  'dolor-y-gloria': {
    // Piano de cámara introspectivo y agridulce en Fa mayor / Re menor
    wave: 'sine',
    bassWave: 'sine',
    cutoff: 2200,
    melodyGain: 0.08,
    bassGain: 0.045,
    melody: [
      [65, 0.6], [69, 0.6], [72, 0.9], [70, 0.3], [69, 0.6], [67, 0.9],
      [65, 0.6], [64, 0.6], [62, 0.9], [65, 0.3], [64, 0.6], [60, 0.9],
      [62, 0.6], [65, 0.6], [69, 0.9], [67, 0.3], [65, 1.2],
    ],
    bass: [
      [41, 1.5], [38, 1.5], [46, 1.5], [48, 1.5],
    ],
  },
  'las-ninas': {
    // Piano delicado nostálgico de los años 90
    wave: 'triangle',
    bassWave: 'sine',
    cutoff: 2400,
    melodyGain: 0.072,
    bassGain: 0.04,
    melody: [
      [72, 0.45], [74, 0.45], [76, 0.9], [74, 0.45], [72, 0.45], [71, 0.9],
      [69, 0.45], [71, 0.45], [72, 0.9], [71, 0.45], [69, 0.45], [67, 0.9],
      [65, 0.45], [69, 0.45], [72, 0.9], [71, 0.45], [72, 1.35],
    ],
    bass: [
      [48, 1.8], [45, 1.8], [41, 1.8], [43, 1.8],
    ],
  },
  'el-buen-patron': {
    // Pizzicato elegante e irónico de comedia negra empresarial
    wave: 'triangle',
    bassWave: 'triangle',
    cutoff: 2000,
    melodyGain: 0.075,
    bassGain: 0.05,
    melody: [
      [64, 0.2], [0, 0.1], [67, 0.2], [0, 0.1], [71, 0.2], [0, 0.1], [70, 0.3], [69, 0.3],
      [64, 0.2], [0, 0.1], [67, 0.2], [0, 0.1], [72, 0.2], [0, 0.1], [71, 0.3], [67, 0.3],
      [69, 0.2], [67, 0.2], [66, 0.2], [64, 0.3], [63, 0.3], [64, 0.6],
    ],
    bass: [
      [40, 0.3], [47, 0.3], [43, 0.3], [47, 0.3],
      [45, 0.3], [47, 0.3], [40, 0.6],
    ],
  },
  alcarras: {
    // Cuerda pastoral cálida de las tierras de Lleida
    wave: 'triangle',
    bassWave: 'sine',
    cutoff: 2250,
    melodyGain: 0.075,
    bassGain: 0.045,
    melody: [
      [67, 0.5], [69, 0.5], [71, 1.0], [74, 0.5], [71, 0.5], [69, 1.0],
      [67, 0.5], [69, 0.5], [72, 1.0], [71, 0.5], [69, 0.5], [67, 1.0],
      [71, 0.5], [74, 0.5], [76, 1.0], [74, 0.5], [72, 0.5], [71, 1.0],
    ],
    bass: [
      [43, 2.0], [48, 2.0], [45, 2.0], [50, 2.0],
    ],
  },
  'as-bestas': {
    // Tensión rural sombría de montaña gallega (Olivier Arson)
    wave: 'sawtooth',
    bassWave: 'sawtooth',
    cutoff: 880,
    melodyGain: 0.048,
    bassGain: 0.05,
    melody: [
      [50, 1.0], [51, 0.5], [50, 1.0], [48, 0.5], [46, 1.5],
      [50, 0.75], [53, 0.75], [51, 0.75], [50, 1.25],
      [55, 0.75], [53, 0.75], [51, 0.75], [50, 1.75],
    ],
    bass: [
      [38, 2.0], [34, 2.0], [36, 2.0], [38, 2.0],
    ],
  },
  'cinco-lobitos': {
    // Canción de cuna tierna en compás de 6/8 cantábrico
    wave: 'sine',
    bassWave: 'sine',
    cutoff: 2300,
    melodyGain: 0.08,
    bassGain: 0.042,
    melody: [
      [67, 0.4], [69, 0.4], [71, 0.8], [69, 0.4], [67, 0.4], [64, 0.8],
      [67, 0.4], [71, 0.4], [74, 0.8], [72, 0.4], [71, 0.4], [69, 0.8],
      [67, 0.4], [69, 0.4], [71, 0.8], [69, 0.4], [67, 1.2],
    ],
    bass: [
      [43, 1.2], [40, 1.2], [48, 1.2], [50, 1.2],
    ],
  },
  'la-sociedad-de-la-nieve': {
    // Himno épico andino solemne y emotivo (Michael Giacchino)
    wave: 'sawtooth',
    bassWave: 'triangle',
    cutoff: 1650,
    melodyGain: 0.055,
    bassGain: 0.055,
    melody: [
      [60, 0.8], [67, 0.8], [65, 0.4], [63, 0.4], [62, 1.2],
      [60, 0.8], [68, 0.8], [67, 0.4], [65, 0.4], [67, 1.2],
      [72, 0.8], [70, 0.4], [68, 0.4], [67, 0.8], [63, 0.4], [62, 0.4], [60, 1.6],
    ],
    bass: [
      [36, 1.8], [43, 1.8], [41, 1.8], [39, 1.8],
    ],
  },
  'el-47': {
    // Pulso urbano esperanzador y épica vecinal en Barcelona
    wave: 'triangle',
    bassWave: 'triangle',
    cutoff: 2250,
    melodyGain: 0.075,
    bassGain: 0.05,
    melody: [
      [62, 0.35], [66, 0.35], [69, 0.7], [71, 0.35], [69, 0.35], [66, 0.7],
      [64, 0.35], [67, 0.35], [71, 0.7], [73, 0.35], [71, 0.35], [69, 0.7],
      [69, 0.35], [74, 0.35], [76, 0.7], [74, 0.35], [73, 0.35], [74, 1.05],
    ],
    bass: [
      [38, 0.35], [38, 0.35], [45, 0.7], [43, 0.35], [43, 0.35], [45, 0.7],
    ],
  },
  'la-infiltrada': {
    // Tensión policial encubierta con pulso firme en Mi menor
    wave: 'triangle',
    bassWave: 'sawtooth',
    cutoff: 1350,
    melodyGain: 0.068,
    bassGain: 0.042,
    melody: [
      [64, 0.3], [67, 0.3], [66, 0.3], [64, 0.3], [63, 0.6], [64, 0.6],
      [67, 0.3], [71, 0.3], [70, 0.3], [67, 0.3], [66, 0.9], [0, 0.3],
      [64, 0.3], [69, 0.3], [67, 0.3], [66, 0.3], [64, 1.2],
    ],
    bass: [
      [40, 0.3], [40, 0.3], [47, 0.3], [40, 0.3],
      [43, 0.3], [43, 0.3], [47, 0.3], [42, 0.3],
    ],
  },
};

const FALLBACK_STYLES: Record<'suspense' | 'mediterraneo' | 'drama' | 'comedia' | 'epica', MovieThemeSpec> = {
  suspense: MOVIE_MAIN_THEMES['tesis'],
  mediterraneo: MOVIE_MAIN_THEMES['mar-adentro'],
  drama: MOVIE_MAIN_THEMES['volver-a-empezar'],
  comedia: MOVIE_MAIN_THEMES['mujeres-al-borde'],
  epica: MOVIE_MAIN_THEMES['la-sociedad-de-la-nieve'],
};

function scheduleTrack(
  ctx: AudioContext,
  destination: AudioNode,
  steps: NoteStep[],
  wave: OscillatorType,
  gainPeak: number,
  baseTime: number,
  maxDurationSec: number,
  oscillators: OscillatorNode[]
) {
  let cursor = 0;
  let stepIdx = 0;
  while (cursor < maxDurationSec - 0.08) {
    const [midi, rawDur] = steps[stepIdx % steps.length];
    const remaining = maxDurationSec - cursor;
    const dur = Math.min(rawDur, remaining);
    if (midi > 0 && dur > 0.06) {
      const start = baseTime + cursor;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(midiToFreq(midi), start);
      const attack = Math.min(0.045, dur * 0.25);
      const sustainEnd = Math.max(start + attack + 0.01, start + dur * 0.9);
      gain.gain.setValueAtTime(0.0008, start);
      gain.gain.exponentialRampToValueAtTime(gainPeak, start + attack);
      gain.gain.exponentialRampToValueAtTime(0.0008, sustainEnd);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
      oscillators.push(osc);
    }
    cursor += rawDur;
    stepIdx++;
  }
}

// Reproduce la melodía principal de 12 segundos específica de cada película
export function playMovieSoundtrackTheme(
  movieId: string,
  fallbackStyle: 'suspense' | 'mediterraneo' | 'drama' | 'comedia' | 'epica' = 'drama'
): { stop: () => void; durationMs: number } {
  const ctx = getAudioContext();
  if (!ctx) return { stop: () => {}, durationMs: SOUNDTRACK_DURATION_MS };

  const spec = MOVIE_MAIN_THEMES[movieId] ?? FALLBACK_STYLES[fallbackStyle];
  const now = ctx.currentTime;
  const oscillators: OscillatorNode[] = [];

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(spec.cutoff, now);

  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.95, now);
  masterGain.gain.setValueAtTime(0.95, now + SOUNDTRACK_DURATION_SEC - 0.45);
  masterGain.gain.linearRampToValueAtTime(0.001, now + SOUNDTRACK_DURATION_SEC);

  filter.connect(masterGain);
  masterGain.connect(ctx.destination);

  scheduleTrack(
    ctx,
    filter,
    spec.melody,
    spec.wave,
    spec.melodyGain,
    now,
    SOUNDTRACK_DURATION_SEC,
    oscillators
  );
  scheduleTrack(
    ctx,
    filter,
    spec.bass,
    spec.bassWave,
    spec.bassGain,
    now,
    SOUNDTRACK_DURATION_SEC,
    oscillators
  );

  const stop = () => {
    try {
      masterGain.gain.cancelScheduledValues(ctx.currentTime);
      masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03);
    } catch {
      // ignore
    }
    oscillators.forEach((o) => {
      try {
        o.stop(ctx.currentTime + 0.06);
      } catch {
        // already stopped
      }
    });
  };

  return { stop, durationMs: SOUNDTRACK_DURATION_MS };
}

export function playSoundtrackMotif(
  style: 'suspense' | 'mediterraneo' | 'drama' | 'comedia' | 'epica'
): () => void {
  return playMovieSoundtrackTheme('', style).stop;
}
