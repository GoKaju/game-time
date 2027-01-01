import BEEP_URL from '../assets/beep.mp3'
import END_URL from '../assets/end.mp3'

const URLS = { beep: BEEP_URL, end: END_URL }
type Sound = keyof typeof URLS

interface LoadedSound {
  bytes: ArrayBuffer
  /** En iOS <audio> suena con el interruptor de silencio; Web Audio no siempre */
  element: HTMLAudioElement
  isUnlocked: boolean
  buffer?: AudioBuffer
}

const sounds: Partial<Record<Sound, LoadedSound>> = {}

// Se descargan completos a un blob: Safari pide el audio por rangos y el
// service worker no los atiende.
const load = async (name: Sound) => {
  try {
    const response = await fetch(URLS[name])
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const bytes = await response.arrayBuffer()
    const element = new Audio(
      URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' })),
    )
    element.preload = 'auto'
    sounds[name] = { bytes, element, isUnlocked: false }
  } catch (error) {
    console.error(`No se pudo cargar el sonido "${name}"`, error)
  }
}
load('beep')
load('end')

let current: Sound | undefined
let context: AudioContext | undefined
let source: AudioBufferSourceNode | undefined

const unlockElement = async (name: Sound) => {
  const sound = sounds[name]
  if (!sound || sound.isUnlocked || current === name) return
  const { element } = sound
  element.muted = true
  try {
    await element.play()
    sound.isUnlocked = true
    if (current !== name) {
      element.pause()
      element.currentTime = 0
    }
  } catch {
    // Se reintenta en el siguiente toque
  } finally {
    element.muted = false
  }
}

/** Respaldo por si el navegador rechaza reproducir el elemento <audio>. */
const prepareFallback = () => {
  if (!context) {
    const { audioSession } = navigator as Navigator & {
      audioSession?: { type: string }
    }
    if (audioSession) audioSession.type = 'playback'
    context = new AudioContext()
  }
  for (const sound of Object.values(sounds)) {
    if (sound.buffer || !sound.bytes.byteLength) continue
    // decodeAudioData vacía `bytes`, así que solo se intenta una vez
    context
      .decodeAudioData(sound.bytes)
      .then(buffer => (sound.buffer = buffer))
      .catch(error => console.error('No se pudo leer el sonido', error))
  }
  context.resume().catch(() => {})
}

/** iOS solo permite audio tras un toque: llamar desde un evento del usuario. */
export const unlockSound = () => {
  unlockElement('beep')
  unlockElement('end')
  prepareFallback()
}

export const stopSound = () => {
  const element = current && sounds[current]?.element
  if (element) {
    element.pause()
    element.currentTime = 0
  }
  source?.stop()
  source = undefined
  current = undefined
}

/** Devuelve si el navegador aceptó reproducirlo. */
export const playSound = async (name: Sound): Promise<boolean> => {
  stopSound()
  current = name
  const sound = sounds[name]
  if (!sound) return false
  const { element, buffer } = sound
  element.muted = false
  element.currentTime = 0
  try {
    await element.play()
    return true
  } catch {
    // Otro sonido o un cambio de turno lo interrumpió: no hay que insistir
    if (current !== name) return true
    if (!buffer || context?.state !== 'running') return false
    source = context.createBufferSource()
    source.buffer = buffer
    source.connect(context.destination)
    source.start()
    return true
  }
}
