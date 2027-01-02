import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import {
  playVictory,
  releaseSound,
  stopSound,
  syncCountdown,
  unlockSound,
} from '../composables/use-sound'
import useTimer from '../composables/use-timer'
import { COLORS } from './colors'

const STORAGE_KEY = 'game-time'
const MAX_SECONDS = 999
const DEFAULT_SECONDS = 30
/** Un segundo toque antes de este tiempo se toma como rebote. */
const TAP_GUARD_MS = 250

export interface Player {
  name: string
  /** Índice en COLORS */
  color: number
  /** No recibe turnos, pero conserva su lugar, nombre y color */
  inactive?: boolean
  wins?: number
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
  const winnerIndex = ref<number | null>(null)
  const timer = useTimer(seconds.value)
  let lastTap = 0

  const nameOf = (index: number) =>
    players.value[index].name.trim() || `Jugador ${index + 1}`

  /** Siguiente jugador activo en la dirección dada; el mismo si no hay otro. */
  const findActive = (from: number, step: 1 | -1) => {
    const count = players.value.length
    for (let offset = 1; offset <= count; offset++) {
      const index = (from + offset * step + count) % count
      if (!players.value[index].inactive) return index
    }
    return from
  }

  const nextIndex = computed(() => findActive(currentIndex.value, 1))
  const activeCount = computed(
    () => players.value.filter(player => !player.inactive).length,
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
    syncCountdown(0, beeps.value)
    navigator.vibrate?.([300, 120, 300])
  })
  watch(timer.remaining, left => {
    if (timer.isRunning.value) syncCountdown(left, beeps.value)
  })

  // turnos
  const goToTurn = (index: number) => {
    stopSound()
    currentIndex.value = index
    isPaused.value = false
    timer.restart()
  }

  const startGame = () => {
    unlockSound()
    timer.setSeconds(seconds.value)
    lastTap = performance.now()
    winnerIndex.value = null
    isPlaying.value = true
    goToTurn(findActive(-1, 1))
  }

  const tap = () => {
    const now = performance.now()
    if (winnerIndex.value !== null) return false
    if (!isPlaying.value || isPaused.value || now - lastTap < TAP_GUARD_MS)
      return false
    lastTap = now
    goToTurn(nextIndex.value)
    return true
  }

  /** Congela el tiempo mientras se mantiene presionada la pantalla. */
  const freeze = () => {
    timer.stop()
    stopSound()
  }

  const unfreeze = () => {
    if (!isPlaying.value || isPaused.value || winnerIndex.value !== null) return
    timer.start()
  }

  const pause = () => {
    if (winnerIndex.value !== null) return
    timer.stop()
    stopSound()
    isPaused.value = true
  }

  const resume = () => {
    unlockSound()
    // Lo inactivaron durante la pausa: el turno es del siguiente
    if (players.value[currentIndex.value].inactive) {
      goToTurn(nextIndex.value)
      return
    }
    isPaused.value = false
    timer.start()
  }

  const restartTurn = () => {
    unlockSound()
    const { inactive } = players.value[currentIndex.value]
    goToTurn(inactive ? nextIndex.value : currentIndex.value)
  }

  const previousTurn = () => {
    unlockSound()
    goToTurn(findActive(currentIndex.value, -1))
  }

  const win = (index: number) => {
    if (!isPlaying.value || isPaused.value || winnerIndex.value !== null) return
    timer.stop()
    playVictory()
    navigator.vibrate?.([100, 60, 100, 60, 400])
    const player = players.value[index]
    player.wins = (player.wins ?? 0) + 1
    winnerIndex.value = index
  }

  /** Quita la victoria marcada por error y deja la partida en pausa. */
  const undoWin = () => {
    if (winnerIndex.value === null) return
    const player = players.value[winnerIndex.value]
    player.wins = Math.max(0, (player.wins ?? 0) - 1)
    winnerIndex.value = null
    pause()
  }

  const resetWins = () => {
    for (const player of players.value) player.wins = 0
  }

  const stopGame = () => {
    winnerIndex.value = null
    stopSound()
    releaseSound()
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
    if (players.value.length <= 1) return
    players.value.splice(index, 1)
    if (activeCount.value === 0) players.value[0].inactive = false
  }

  /** Activa o inactiva; siempre queda al menos uno activo. */
  const togglePlayer = (index: number) => {
    const player = players.value[index]
    if (!player.inactive && activeCount.value <= 1) return
    player.inactive = !player.inactive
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
    activeCount,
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
    freeze,
    unfreeze,
    winnerIndex,
    win,
    undoWin,
    playAgain: startGame,
    resetWins,
    stopGame,
    addPlayer,
    removePlayer,
    togglePlayer,
    movePlayer,
    changeColor,
    setSeconds,
  }
})
