<script setup lang="ts">
import { computed } from 'vue'
import { COLORS } from '../store/colors'
import { useGameStore } from '../store/use-game-time'
import TrophyIcon from './TrophyIcon.vue'

const CONFETTI_COUNT = 70

const props = defineProps<{ winner: number }>()
const game = useGameStore()

const color = computed(() => COLORS[game.players[props.winner].color])
const wins = computed(() => game.players[props.winner].wins ?? 0)

const confetti = Array.from({ length: CONFETTI_COUNT }, (_, index) => ({
  left: `${Math.random() * 100}%`,
  background: COLORS[index % COLORS.length].background,
  animationDuration: `${2.2 + Math.random() * 2.4}s`,
  animationDelay: `${-Math.random() * 1.5}s`,
  '--turn': `${360 + Math.random() * 900}deg`,
}))
</script>

<template>
  <div
    class="victory"
    role="alertdialog"
    aria-label="Victoria"
    :style="{ background: color.background, color: color.text }"
  >
    <i v-for="(piece, index) in confetti" :key="index" :style="piece"></i>
    <TrophyIcon class="trophy" />
    <h2>Victoria!</h2>
    <p class="name">{{ game.nameOf(winner) }}</p>
    <p>{{ wins === 1 ? '1 victoria' : `${wins} victorias` }}</p>
    <button class="big-button again" @click="game.playAgain">
      Jugar otra vez
    </button>
    <div class="actions">
      <button @click="game.undoWin">Deshacer</button>
      <button @click="game.stopGame">Terminar</button>
    </div>
  </div>
</template>

<style scoped>
.victory {
  position: absolute;
  inset: 0;
  display: grid;
  gap: 10px;
  place-content: safe center;
  justify-items: center;
  padding: calc(20px + env(safe-area-inset-top)) 20px
    calc(20px + env(safe-area-inset-bottom));
  overflow: hidden auto;
  text-align: center;
  touch-action: pan-y;
}

i {
  position: absolute;
  top: -24px;
  width: 11px;
  height: 18px;
  border: 1px solid #ffffff80;
  pointer-events: none;
  animation: fall linear infinite;
}

/* El confeti cae por detrás del texto */
.trophy,
h2,
p {
  position: relative;
}

.trophy {
  width: min(44vw, 30vh);
  animation: pop 0.7s cubic-bezier(0.2, 1.6, 0.4, 1) both;
}

h2 {
  font-size: clamp(48px, 15vmin, 96px);
  animation: pop 0.7s 0.15s cubic-bezier(0.2, 1.6, 0.4, 1) both;
}

p {
  margin: 0;
  font-size: 20px;
}

.name {
  font: clamp(30px, 9vmin, 60px) / 1.05 var(--font-title);
  overflow-wrap: anywhere;
}

button {
  position: relative;
  background: #fff;
  color: var(--ink);
}

.again {
  margin-top: 10px;
}

.actions {
  display: flex;
  gap: 10px;
}

.actions button {
  min-height: 44px;
  padding: 0 20px;
  border-radius: 22px;
}

@keyframes fall {
  to {
    transform: translateY(calc(100vh + 48px)) rotate(var(--turn));
  }
}

@keyframes pop {
  from {
    opacity: 0;
    transform: scale(0.2) rotate(-12deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  i {
    display: none;
  }

  .trophy,
  h2 {
    animation: none;
  }
}
</style>
