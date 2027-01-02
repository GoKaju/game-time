import { computed, ref } from 'vue'

const TICK_MS = 50

/**
 * Cuenta regresiva basada en una hora límite, no en contar intervalos: así no
 * se atrasa cuando el navegador frena los temporizadores.
 */
export default function useTimer(seconds: number = 60) {
  const duration = ref(seconds * 1000)
  const remaining = ref(duration.value)
  const isRunning = ref(false)
  const isFinished = computed(() => remaining.value <= 0)

  let deadline = 0
  let timeout: ReturnType<typeof setTimeout> | undefined
  let endHandler: (() => void) | undefined

  const stop = () => {
    clearTimeout(timeout)
    isRunning.value = false
  }

  // El último avance cae justo en la hora límite
  const schedule = () => {
    timeout = setTimeout(tick, Math.min(TICK_MS, remaining.value))
  }

  const tick = () => {
    remaining.value = Math.max(0, deadline - performance.now())
    if (remaining.value > 0) {
      schedule()
      return
    }
    stop()
    endHandler?.()
  }

  const start = () => {
    stop()
    if (isFinished.value) return
    deadline = performance.now() + remaining.value
    isRunning.value = true
    schedule()
  }

  const reset = () => {
    stop()
    remaining.value = duration.value
  }

  const restart = () => {
    reset()
    start()
  }

  const setSeconds = (value: number) => {
    duration.value = value * 1000
    reset()
  }

  const onEndTime = (callback: () => void) => {
    endHandler = callback
  }

  return {
    duration,
    remaining,
    isRunning,
    isFinished,
    onEndTime,
    setSeconds,
    start,
    stop,
    reset,
    restart,
  }
}
