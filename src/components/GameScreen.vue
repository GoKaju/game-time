<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch, watchEffect } from 'vue'
import { unlockSound } from '../composables/use-sound'
import useWakeLock from '../composables/use-wake-lock'
import { COLORS } from '../store/colors'
import { useGameStore } from '../store/use-game-time'
import TrophyIcon from './TrophyIcon.vue'
import VictoryScreen from './VictoryScreen.vue'

const HOLD_MS = 3000
/** Antes de esto es un toque normal y no se muestra el aviso */
const HOLD_HINT_MS = 600

const game = useGameStore()
useWakeLock()

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

// Destello blanco de aviso: máximo 2 por segundo, por fotosensibilidad
const isFlashing = computed(() => {
  const seconds = game.remaining / 1000
  if (reducedMotion || game.isPaused || game.isFinished) return false
  if (seconds > 10 || game.remaining >= game.duration) return false
  return seconds > 5 ? seconds % 1 > 0.8 : seconds % 0.5 > 0.35
})

const color = computed(() =>
  isFlashing.value
    ? { background: '#ffffff', text: '#1b1613' }
    : COLORS[game.players[game.currentIndex].color],
)

const tenths = computed(() => Math.ceil(game.remaining / 100))
const elapsed = computed(() => 1 - game.remaining / game.duration)

const wins = computed(() => game.players[game.currentIndex].wins)

const hint = computed(() =>
  game.activeCount > 1
    ? `Toca para pasar a ${game.nameOf(game.nextIndex)}`
    : 'Toca para reiniciar',
)

// Mantener presionado marca la victoria de quien tenía el turno al tocar. El
// turno pasa de inmediato igual, pero su tiempo no corre hasta soltar.
const holder = ref<number | null>(null)
let holdPointer: number | undefined
let presser = 0
let holdTimeouts: ReturnType<typeof setTimeout>[] = []

const cancelHold = () => {
  holdTimeouts.forEach(clearTimeout)
  holdTimeouts = []
  if (holdPointer !== undefined) game.unfreeze()
  holdPointer = undefined
  holder.value = null
}

const startHold = (pointerId: number) => {
  cancelHold()
  holdPointer = pointerId
  game.freeze()
  holdTimeouts = [
    setTimeout(() => (holder.value = presser), HOLD_HINT_MS),
    setTimeout(() => {
      cancelHold()
      game.win(presser)
    }, HOLD_MS),
  ]
}

const onPointerEnd = (event: PointerEvent) => {
  if (event.pointerId === holdPointer) cancelHold()
  unlockSound()
}

// El turno cambia al apoyar el dedo: vale aunque se deslice, se mantenga
// presionado o haya otro dedo en la pantalla.
const onPointerDown = (event: PointerEvent) => {
  if (event.pointerType === 'mouse' && event.button !== 0) return
  // Un rebote del dedo no pasa turno: sigue contando para quien ya tocó
  const current = game.currentIndex
  if (game.tap()) presser = current
  startHold(event.pointerId)
}

// Los toques ya se atendieron en pointerdown; esto es solo para el teclado
const onClick = (event: MouseEvent) => {
  if (event.detail === 0) game.tap()
}

const onKeydown = (event: KeyboardEvent) => {
  if (event.key !== 'Escape' || game.winnerIndex !== null) return
  if (game.isPaused) game.resume()
  else game.pause()
}

// Con el foco en la zona de toque, espacio o Enter también pasan el turno
const tapArea = ref<HTMLButtonElement>()
const focusTapArea = () => tapArea.value?.focus({ preventScroll: true })
watch(
  () => game.isPaused,
  isPaused => {
    if (!isPaused) focusTapArea()
  },
  { flush: 'post' },
)

// Pinta también las zonas que iOS deja fuera de la pantalla
const root = document.documentElement
watchEffect(() => {
  root.style.background =
    game.winnerIndex === null
      ? color.value.background
      : COLORS[game.players[game.winnerIndex].color].background
})

onMounted(() => {
  focusTapArea()
  window.scrollTo(0, 0)
  root.style.overflow = 'hidden'
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('blur', cancelHold)
})
onUnmounted(() => {
  cancelHold()
  root.style.overflow = ''
  root.style.background = ''
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('blur', cancelHold)
})
</script>

<template>
  <div
    class="game"
    :style="{ background: color.background, color: color.text }"
    @contextmenu.prevent
    @selectstart.prevent
    @dragstart.prevent
    @gesturestart.prevent
    @dblclick.prevent
  >
    <div
      class="elapsed"
      :class="{ light: color.background === '#161616' }"
      :style="{ transform: `scaleY(${elapsed})` }"
    ></div>

    <!-- touchstart.prevent evita desplazamiento, zoom, lupa y selección -->
    <button
      ref="tapArea"
      class="tap"
      @pointerdown.prevent="onPointerDown"
      @pointerup="onPointerEnd"
      @pointercancel="onPointerEnd"
      @touchstart.prevent
      @touchmove.prevent
      @click="onClick"
    >
      <span class="name">
        {{ game.nameOf(game.currentIndex) }}
        <span v-if="wins" class="wins"><TrophyIcon />{{ wins }}</span>
      </span>
      <span v-if="game.isFinished" class="time finished">Tiempo!</span>
      <span v-else class="time" :class="{ long: tenths >= 1000 }"
        >{{ Math.floor(tenths / 10) }}<small>.{{ tenths % 10 }}</small></span
      >
      <span class="hint">
        {{ hint }}<br /><small>Mantén 3 segundos para marcar victoria</small>
      </span>
    </button>

    <button class="pause" aria-label="Pausar" @click="game.pause">
      <svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" /></svg>
    </button>

    <div v-if="holder !== null" class="hold" role="status">
      <TrophyIcon />
      <span>Sigue presionando: victoria de {{ game.nameOf(holder) }}</span>
      <div
        class="progress"
        :style="{
          background: COLORS[game.players[holder].color].background,
          animationDuration: `${HOLD_MS - HOLD_HINT_MS}ms`,
        }"
      ></div>
    </div>

    <VictoryScreen
      v-if="game.winnerIndex !== null"
      :winner="game.winnerIndex"
    />

    <div v-if="game.isPaused" class="menu">
      <h2>Pausa</h2>
      <button class="big-button continue" @click="game.resume">
        Continuar
      </button>
      <button class="big-button" @click="game.restartTurn">
        Reiniciar turno
      </button>
      <button class="big-button" @click="game.previousTurn">
        Turno anterior
      </button>
      <button class="big-button" @click="game.stopGame">Terminar</button>
      <template v-if="game.players.length > 1">
        <p>Toca un jugador para inactivarlo o activarlo</p>
        <div class="roster">
          <button
            v-for="(player, index) in game.players"
            :key="index"
            :class="{ inactive: player.inactive }"
            :style="{
              background: COLORS[player.color].background,
              color: COLORS[player.color].text,
            }"
            :aria-pressed="!player.inactive"
            @click="game.togglePlayer(index)"
          >
            {{ game.nameOf(index) }}
          </button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.game {
  position: fixed;
  inset: 0;
  overflow: hidden;
  touch-action: none;
}

.elapsed {
  position: absolute;
  inset: 0;
  background: #00000038;
  transform-origin: top;
  pointer-events: none;
}

.elapsed.light {
  background: #ffffff2e;
}

.tap {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: calc(20px + env(safe-area-inset-top))
    calc(20px + env(safe-area-inset-right))
    calc(20px + env(safe-area-inset-bottom))
    calc(20px + env(safe-area-inset-left));
  background: none;
  touch-action: none;
}

.tap:focus-visible {
  outline-offset: -8px;
}

.tap span {
  pointer-events: none;
}

.name {
  max-width: calc(100% - 120px);
  padding-top: 6px;
  font: clamp(34px, 8vmin, 64px) / 1.05 var(--font-title);
  overflow-wrap: anywhere;
}

.time {
  font: min(38vw, 58vh) / 0.9 var(--font-title);
  white-space: nowrap;
}

.time.long {
  font-size: min(28vw, 58vh);
}

.time.finished {
  font-size: min(20vw, 40vh);
}

.time small {
  font-size: 0.5em;
}

.hint {
  font-size: 19px;
  overflow-wrap: anywhere;
}

.hint small {
  font-size: 15px;
}

.wins {
  display: flex;
  gap: 6px;
  align-items: center;
  justify-content: center;
  font-size: 0.7em;
}

.wins svg {
  width: 1.1em;
}

.hold {
  position: absolute;
  top: calc(86px + env(safe-area-inset-top));
  left: 50%;
  display: grid;
  grid-template-columns: 56px 1fr;
  gap: 12px;
  align-items: center;
  width: min(360px, calc(100% - 32px));
  padding: 14px 14px 26px;
  border-radius: 18px;
  overflow: hidden;
  background: #fff;
  color: var(--ink);
  font-size: 19px;
  overflow-wrap: anywhere;
  pointer-events: none;
  transform: translateX(-50%);
}

.progress {
  position: absolute;
  inset: auto 0 0;
  height: 12px;
  transform-origin: left;
  animation: fill linear both;
}

@keyframes fill {
  from {
    transform: scaleX(0);
  }
}

.pause {
  position: absolute;
  top: calc(14px + env(safe-area-inset-top));
  right: calc(14px + env(safe-area-inset-right));
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  padding: 0;
  border-radius: 50%;
  background: #fff;
  color: var(--ink);
}

.pause svg {
  width: 26px;
  stroke: currentColor;
  stroke-width: 2.4;
  stroke-linecap: round;
}

.menu {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-columns: min(320px, 100%);
  gap: 12px;
  place-content: safe center;
  padding: calc(20px + env(safe-area-inset-top)) 20px
    calc(20px + env(safe-area-inset-bottom));
  overflow: auto;
  overscroll-behavior: contain;
  background: var(--ink);
  color: #fff;
  touch-action: pan-y;
}

.menu h2 {
  font-size: 48px;
  text-align: center;
}

.menu button {
  background: #4b403b;
}

.menu p {
  margin: 8px 0 0;
  text-align: center;
}

.roster {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
}

.roster button {
  min-height: 44px;
  padding: 0 14px;
  border: 2px solid #fff;
  border-radius: 22px;
  overflow-wrap: anywhere;
}

.roster .inactive {
  border-style: dashed;
  opacity: 0.45;
  text-decoration: line-through;
}

.menu .continue {
  background: var(--amber);
  color: var(--ink);
}
</style>
