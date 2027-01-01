import BEEP_URL from '../assets/beep.mp3'
import END_URL from '../assets/end.mp3'

const URLS = { beep: BEEP_URL, end: END_URL }
type Sound = keyof typeof URLS

let context: AudioContext | undefined
let current: AudioBufferSourceNode | undefined
const buffers: Partial<Record<Sound, AudioBuffer>> = {}

const load = async (name: Sound) => {
  if (!context || buffers[name]) return
  try {
    const response = await fetch(URLS[name])
    buffers[name] = await context.decodeAudioData(await response.arrayBuffer())
  } catch (error) {
    console.error(`No se pudo cargar el sonido "${name}"`, error)
  }
}

/** iOS solo permite audio tras un toque: llamar desde un evento del usuario. */
export const unlockSound = () => {
  if (!context) {
    // En iOS 16.4+ hace que la alarma suene aun con el modo silencio
    const { audioSession } = navigator as Navigator & {
      audioSession?: { type: string }
    }
    if (audioSession) audioSession.type = 'playback'
    context = new AudioContext()
  }
  context.resume().catch(() => {})
  load('beep')
  load('end')
}

export const stopSound = () => {
  current?.stop()
  current = undefined
}

export const playSound = (name: Sound) => {
  const buffer = buffers[name]
  if (!context || !buffer) return
  stopSound()
  current = context.createBufferSource()
  current.buffer = buffer
  current.connect(context.destination)
  current.start()
}
