import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { playSound, stopSound, unlockSound } from '../composables/use-sound'
import useTimer from '../composables/use-timer'
import { COLORS } from './colors'

const STORAGE_KEY = 'game-time'
const MAX_SECONDS = 999
const DEFAULT_SECONDS = 30
const BEEP_FROM_SECONDS = 5
/** Un segundo toque antes de este tiempo se toma como rebote. */
const TAP_GUARD_MS = 250

export interface Player {
  name: string
  /** Índice en COLORS */
  color: number
}

interface Settings {
  seconds: number
  beeps: boolean
  players: Player[]
}

const loadSettings = (): Settings => {
  const defaults: Settings = {
    seconds: DEFAULT_SECONDS,
    beeps: true,
    players: [0, 1].map(color => ({ name: `Jugador ${color + 1}`, color })),
  }
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    return saved?.players?.length ? { ...defaults, ...saved } : defaults
  } catch {
    return defaults
  }
}

export const useGameStore = defineStore('game-time', () => {
  const settings = loadSettings()
  const players = ref(settings.players)
  const seconds = ref(settings.seconds)
  const beeps = ref(settings.beeps)

  const isPlaying = ref(false)
  const isPaused = ref(false)
  const currentIndex = ref(0)
  const timer = useTimer(seconds.value)
  let lastTap = 0

  const nameOf = (index: number) =>
    players.value[index].name.trim() || `Jugador ${index + 1}`

  const nextIndex = computed(
    () => (currentIndex.value + 1) % players.value.length,
  )
  const canAddPlayer = computed(() => players.value.length < COLORS.length)

  watch(
    [players, seconds, beeps],
    () => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            players: players.value,
            seconds: seconds.value,
            beeps: beeps.value,
          }),
        )
      } catch {
        // Sin almacenamiento (modo privado): solo se pierde el recuerdo
      }
    },
    { deep: true },
  )

  // sonidos
  timer.onEndTime(() => {
    playSound('end')
    navigator.vibrate?.([300, 120, 300])
  })
  watch(
    () => Math.ceil(timer.remaining.value / 1000),
    (left, previous) => {
      if (!beeps.value || !timer.isRunning.value || left >= previous) return
      if (left > 0 && left <= BEEP_FROM_SECONDS) playSound('beep')
    },
  )

  // turnos
  const goToTurn = (index: number) => {
    const count = players.value.length
    stopSound()
    currentIndex.value = (index + count) % count
    isPaused.value = false
    timer.restart()
  }

  const startGame = () => {
    unlockSound()
    timer.setSeconds(seconds.value)
    lastTap = performance.now()
    isPlaying.value = true
    goToTurn(0)
  }

  const tap = () => {
    const now = performance.now()
    if (!isPlaying.value || isPaused.value || now - lastTap < TAP_GUARD_MS)
      return
    lastTap = now
    goToTurn(nextIndex.value)
  }

  const pause = () => {
    timer.stop()
    stopSound()
    isPaused.value = true
  }

  const resume = () => {
    unlockSound()
    isPaused.value = false
    timer.start()
  }

  const restartTurn = () => {
    unlockSound()
    goToTurn(currentIndex.value)
  }

  const previousTurn = () => {
    unlockSound()
    goToTurn(currentIndex.value - 1)
  }

  const stopGame = () => {
    stopSound()
    timer.reset()
    isPaused.value = false
    isPlaying.value = false
  }

  // configuración
  const addPlayer = () => {
    if (!canAddPlayer.value) return
    const color = COLORS.findIndex(
      (_, index) => !players.value.some(player => player.color === index),
    )
    let number = players.value.length + 1
    while (players.value.some(({ name }) => name === `Jugador ${number}`))
      number++
    players.value.push({ name: `Jugador ${number}`, color })
  }

  const removePlayer = (index: number) => {
    if (players.value.length > 1) players.value.splice(index, 1)
  }

  const movePlayer = (from: number, to: number) => {
    if (to < 0 || to >= players.value.length || from === to) return
    const [player] = players.value.splice(from, 1)
    players.value.splice(to, 0, player)
  }

  /** Pasa al siguiente color libre; si no quedan, intercambia con su dueño. */
  const changeColor = (index: number) => {
    const player = players.value[index]
    const ownerOf = (color: number) =>
      players.value.find(other => other.color === color)
    let color = player.color
    do color = (color + 1) % COLORS.length
    while (canAddPlayer.value && ownerOf(color))

    const owner = ownerOf(color)
    if (owner) owner.color = player.color
    player.color = color
  }

  const setSeconds = (value: number) => {
    seconds.value = Math.min(
      MAX_SECONDS,
      Math.max(1, Math.round(value) || DEFAULT_SECONDS),
    )
  }

  return {
    players,
    seconds,
    beeps,
    isPlaying,
    isPaused,
    currentIndex,
    nextIndex,
    canAddPlayer,
    duration: timer.duration,
    remaining: timer.remaining,
    isFinished: timer.isFinished,
    nameOf,
    startGame,
    tap,
    pause,
    resume,
    restartTurn,
    previousTurn,
    stopGame,
    addPlayer,
    removePlayer,
    movePlayer,
    changeColor,
    setSeconds,
  }
})
