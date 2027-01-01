import { onMounted, onUnmounted } from 'vue'

/** Mantiene la pantalla encendida mientras el componente está montado. */
export default function useWakeLock() {
  let lock: WakeLockSentinel | undefined
  let active = false

  const request = async () => {
    if (!active || document.hidden) return
    try {
      const sentinel = await navigator.wakeLock.request('screen')
      if (active) lock = sentinel
      else await sentinel.release()
    } catch {
      // No disponible o rechazado (p. ej. batería baja): se juega igual
    }
  }

  onMounted(() => {
    active = true
    request()
    // El sistema lo libera al salir de la app
    document.addEventListener('visibilitychange', request)
  })
  onUnmounted(() => {
    active = false
    document.removeEventListener('visibilitychange', request)
    lock?.release().catch(() => {})
  })
}
