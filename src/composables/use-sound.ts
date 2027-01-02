import END_URL from '../assets/end.mp3'

/**
 * La cuenta final es una sola pista: silencio, cinco pitidos y la alarma. Se
 * inicia unos segundos antes y se ajusta al reloj durante los silencios; así
 * la demora de iOS al arrancar un audio no retrasa ni recorta los sonidos.
 * Usa <audio> porque iOS calla Web Audio con el interruptor de silencio.
 */
const RATE = 44100
const LEAD = 3
const BEEPS = 5
const ALARM_AT = LEAD + BEEPS
const BEEP_LENGTH = 0.25
const BEEP_HZ = 2000
/** Entrada a la pista sin pitidos: justo después del último */
const ALARM_ONLY_FROM = ALARM_AT - 1 + BEEP_LENGTH
const TEST_FROM = ALARM_AT - 1.4

let track: HTMLAudioElement | undefined
let isUnlocked = false
let isActive = false

/** Alarma sin el silencio inicial del archivo y a volumen máximo. */
const loadAlarm = async () => {
  const response = await fetch(END_URL)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const decoder = new OfflineAudioContext(1, 1, RATE)
  const decoded = await decoder.decodeAudioData(await response.arrayBuffer())
  const samples = decoded.getChannelData(0)
  const peak = samples.reduce((max, value) => Math.max(max, Math.abs(value)), 0)
  const start = samples.findIndex(value => Math.abs(value) > peak * 0.1)
  return samples.slice(start).map(value => (value / peak) * 0.98)
}

/** Dos armónicos agudos, donde el altavoz de un teléfono rinde más. */
const beepSample = (index: number) => {
  const time = index / RATE
  const fade = Math.min(1, time / 0.004, (BEEP_LENGTH - time) / 0.02)
  const wave = (harmonic: number) =>
    Math.sin(2 * Math.PI * BEEP_HZ * harmonic * time)
  return Math.tanh(2.5 * (wave(1) + 0.4 * wave(2))) * 0.95 * fade
}

const encodeWav = (samples: Float32Array) => {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2))
  const text = (offset: number, value: string) =>
    [...value].forEach((char, i) =>
      view.setUint8(offset + i, char.charCodeAt(0)),
    )
  text(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  text(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, RATE, true)
  view.setUint32(28, RATE * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  text(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  samples.forEach((value, i) => view.setInt16(44 + i * 2, value * 32767, true))
  return new Blob([view], { type: 'audio/wav' })
}

export const loadSound = async () => {
  try {
    const alarm = await loadAlarm()
    const samples = new Float32Array(ALARM_AT * RATE + alarm.length)
    for (let beep = 0; beep < BEEPS; beep++) {
      for (let i = 0; i < BEEP_LENGTH * RATE; i++) {
        samples[(LEAD + beep) * RATE + i] = beepSample(i)
      }
    }
    samples.set(alarm, ALARM_AT * RATE)
    track = new Audio(URL.createObjectURL(encodeWav(samples)))
    track.preload = 'auto'
  } catch (error) {
    console.error('No se pudo cargar el sonido', error)
  }
}

/** iOS solo permite audio tras un toque: llamar desde un evento del usuario. */
export const unlockSound = async () => {
  if (!track || isUnlocked || isActive) return
  track.muted = true
  try {
    await track.play()
    isUnlocked = true
    if (!isActive) track.pause()
  } catch {
    // Se reintenta en el siguiente toque
  } finally {
    track.muted = false
  }
}

const playFrom = async (position: number) => {
  if (!track) return false
  isActive = true
  track.muted = false
  track.playbackRate = 1
  track.currentTime = position
  try {
    await track.play()
    return true
  } catch {
    // Si ya no está activa, la detuvo un cambio de turno: no es un fallo
    return !isActive
  }
}

export const stopSound = () => {
  if (!isActive) return
  isActive = false
  track?.pause()
}

/** Llamar en cada avance del reloj: arranca la pista y la mantiene a tiempo. */
export const syncCountdown = (remainingMs: number, withBeeps: boolean) => {
  const position = ALARM_AT - remainingMs / 1000
  if (!isActive) {
    if (position >= (withBeeps ? 0 : ALARM_ONLY_FROM)) playFrom(position)
    return
  }
  if (!track || track.paused || track.seeking) return

  // Corrige con la velocidad, que no produce cortes, y solo en los silencios
  const isBeeping =
    withBeeps && position > LEAD - 0.1 && position % 1 < BEEP_LENGTH + 0.05
  const drift = position - track.currentTime
  const isOnTime = Math.abs(drift) < 0.012 || position >= ALARM_AT
  const rate =
    isBeeping || isOnTime ? 1 : 1 + Math.max(-0.4, Math.min(0.4, drift * 3))
  if (Math.abs(track.playbackRate - rate) > 0.01) track.playbackRate = rate
}

/** Un pitido y la alarma. Devuelve si el navegador aceptó reproducirlos. */
export const testSound = () => {
  stopSound()
  return playFrom(TEST_FROM)
}
