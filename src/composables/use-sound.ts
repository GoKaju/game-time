/**
 * Sonidos sintetizados: no hay archivos que cargar ni que demoren en arrancar.
 * Cada uno se programa un instante antes en el reloj de audio, que es exacto.
 */
/** Segundos restantes de cada pitido: cada 1/2 s, luego 1/4 y al final 1/8 */
const BEEPS_AT = [
  ...[5, 4.5, 4, 3.5],
  ...[3, 2.75, 2.5, 2.25, 2, 1.75, 1.5, 1.25],
  ...[1, 0.875, 0.75, 0.625, 0.5, 0.375, 0.25, 0.125],
]
const LOOKAHEAD = 0.25
const TEST_RELEASE_MS = 4000

interface Tone {
  hz: number
  /** Segundos desde el inicio del sonido */
  at?: number
  length: number
  type: OscillatorType
  volume: number
}

/** Pulso corto y agudo, tipo osciloscopio */
const BEEP: Tone[] = [{ hz: 2000, length: 0.05, type: 'sine', volume: 0.6 }]
/** Bocina: dos tonos casi iguales que vibran al sumarse */
const ALARM: Tone[] = [
  { hz: 220, length: 0.9, type: 'sawtooth', volume: 0.5 },
  { hz: 227, length: 0.9, type: 'square', volume: 0.45 },
]
/** Fanfarria ascendente: do, mi, sol, do */
const FANFARE: Tone[] = [
  { hz: 523, at: 0, length: 0.13, type: 'square', volume: 0.6 },
  { hz: 659, at: 0.14, length: 0.13, type: 'square', volume: 0.6 },
  { hz: 784, at: 0.28, length: 0.13, type: 'square', volume: 0.6 },
  { hz: 1047, at: 0.42, length: 0.7, type: 'square', volume: 0.6 },
]

let context: AudioContext | undefined
let output: GainNode | undefined
let silence: HTMLAudioElement | undefined
let releaseTimeout: ReturnType<typeof setTimeout> | undefined
const scheduled = new Set<number>()

/** Un segundo de silencio en WAV (8 bits, 8 kHz). */
const createSilence = () => {
  const length = 8000
  const bytes = new Uint8Array(44 + length).fill(128)
  const view = new DataView(bytes.buffer)
  const text = (offset: number, value: string) =>
    [...value].forEach((char, i) => (bytes[offset + i] = char.charCodeAt(0)))
  text(0, 'RIFF')
  view.setUint32(4, 36 + length, true)
  text(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, 8000, true)
  view.setUint32(28, 8000, true)
  view.setUint16(32, 1, true)
  view.setUint16(34, 8, true)
  text(36, 'data')
  view.setUint32(40, length, true)
  const element = new Audio(
    URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' })),
  )
  element.loop = true
  return element
}

/** iOS solo permite audio tras un toque: llamar desde un evento del usuario. */
export const unlockSound = async () => {
  clearTimeout(releaseTimeout)
  if (!context) {
    const { audioSession } = navigator as Navigator & {
      audioSession?: { type: string }
    }
    if (audioSession) audioSession.type = 'playback'
    context = new AudioContext({ latencyHint: 'interactive' })
  }
  // Con un <audio> sonando, iOS no calla Web Audio con el modo silencio
  silence ??= createSilence()
  if (silence.paused) silence.play().catch(() => {})
  if (context.state !== 'running') await context.resume().catch(() => {})
}

/** Suelta el canal de audio del teléfono al terminar de jugar. */
export const releaseSound = () => {
  silence?.pause()
}

export const stopSound = () => {
  output?.disconnect()
  output = undefined
  scheduled.clear()
}

const play = (tones: Tone[], delay: number) => {
  if (!context) return
  if (!output) {
    output = context.createGain()
    output.connect(context.destination)
  }
  const start = context.currentTime + Math.max(0, delay)
  for (const { hz, at = 0, length, type, volume } of tones) {
    const from = start + at
    const to = from + length
    const oscillator = context.createOscillator()
    const envelope = context.createGain()
    oscillator.type = type
    oscillator.frequency.value = hz
    envelope.gain.setValueAtTime(0, from)
    envelope.gain.linearRampToValueAtTime(volume, from + 0.004)
    envelope.gain.setValueAtTime(volume, to - 0.01)
    envelope.gain.linearRampToValueAtTime(0, to)
    oscillator.connect(envelope).connect(output)
    oscillator.start(from)
    oscillator.stop(to)
  }
}

/** Llamar en cada avance del reloj: programa lo que está por sonar. */
export const syncCountdown = (remainingMs: number, withBeeps: boolean) => {
  if (context?.state !== 'running') return
  const latency = Math.min(LOOKAHEAD, context.outputLatency || 0)
  for (const second of withBeeps ? [...BEEPS_AT, 0] : [0]) {
    const delay = remainingMs / 1000 - second
    if (scheduled.has(second) || delay - latency > LOOKAHEAD) continue
    scheduled.add(second)
    // Un pitido atrasado se omite; la alarma suena siempre
    if (second === 0) play(ALARM, delay - latency)
    else if (delay > -0.05) play(BEEP, delay - latency)
  }
}

export const playVictory = () => {
  stopSound()
  if (context?.state === 'running') play(FANFARE, 0)
}

/** Un pitido y la alarma. Devuelve si el audio del navegador está activo. */
export const testSound = async () => {
  await unlockSound()
  stopSound()
  if (context?.state !== 'running') return false
  play(BEEP, 0)
  play(ALARM, 1)
  releaseTimeout = setTimeout(releaseSound, TEST_RELEASE_MS)
  return true
}
