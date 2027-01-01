<script setup lang="ts">
import { COLORS } from '../store/colors'
import { useGameStore } from '../store/use-game-time'
import StopwatchIllustration from './StopwatchIllustration.vue'

const PRESETS = [15, 30, 60, 90, 120]

const game = useGameStore()

// Solo iOS define `standalone`; es false en Safari y true ya instalada
const canInstallOnIos =
  (navigator as Navigator & { standalone?: boolean }).standalone === false

const onSecondsChange = (event: Event) => {
  const input = event.target as HTMLInputElement
  game.setSeconds(Number(input.value))
  input.value = String(game.seconds)
}

const playerStyle = (color: number) => ({
  background: COLORS[color].background,
  color: COLORS[color].text,
})
</script>

<template>
  <main>
    <h1>Game Time</h1>

    <section class="time">
      <div class="watch">
        <StopwatchIllustration />
        <input
          type="number"
          inputmode="numeric"
          min="1"
          max="999"
          aria-label="Segundos por turno"
          :value="game.seconds"
          @focus="($event.target as HTMLInputElement).select()"
          @change="onSecondsChange"
        />
      </div>
      <span>Segundos por turno</span>
      <div class="presets">
        <button
          v-for="preset in PRESETS"
          :key="preset"
          :aria-pressed="preset === game.seconds"
          @click="game.setSeconds(preset)"
        >
          {{ preset }}
        </button>
      </div>
      <label>
        <input v-model="game.beeps" type="checkbox" />
        Pitidos en los últimos 5 segundos
      </label>
    </section>

    <section class="players">
      <h2>Jugadores</h2>
      <div
        v-for="(player, index) in game.players"
        :key="index"
        class="player"
        :style="playerStyle(player.color)"
      >
        <button
          :aria-label="`Cambiar color, ahora ${COLORS[player.color].name}`"
          @click="game.changeColor(index)"
        >
          <svg viewBox="0 0 24 24">
            <path
              d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z"
            />
          </svg>
        </button>
        <input
          v-model="player.name"
          maxlength="18"
          autocomplete="off"
          :aria-label="`Nombre del jugador ${index + 1}`"
        />
        <button
          v-if="game.players.length > 1"
          :aria-label="`Quitar a ${game.nameOf(index)}`"
          @click="game.removePlayer(index)"
        >
          <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <button v-if="game.canAddPlayer" class="add" @click="game.addPlayer">
        Agregar jugador
      </button>
      <p v-if="canInstallOnIos">
        Para instalarla, toca Compartir y luego Agregar a inicio.
      </p>
      <button class="big-button start" @click="game.startGame">Jugar</button>
    </section>
  </main>
</template>

<style scoped>
main {
  display: grid;
  gap: 20px 56px;
  align-content: center;
  justify-items: center;
  max-width: 1040px;
  min-height: 100%;
  margin: auto;
  padding: calc(24px + env(safe-area-inset-top))
    calc(20px + env(safe-area-inset-right))
    calc(24px + env(safe-area-inset-bottom))
    calc(20px + env(safe-area-inset-left));
}

h1 {
  font-size: 52px;
  text-align: center;
}

h2 {
  font-size: 30px;
}

.time {
  display: grid;
  gap: 16px;
  justify-items: center;
  width: 100%;
}

.watch {
  position: relative;
  width: min(56vw, 300px);
}

.watch svg {
  display: block;
}

.watch input {
  position: absolute;
  left: 29%;
  top: 50.5%;
  width: 42%;
  height: 21%;
  padding: 8px 0 0;
  border: 0;
  border-radius: 12px;
  background: none;
  text-align: center;
  font: clamp(40px, 13vw, 54px) / 1 var(--font-title);
  appearance: textfield;
}

.watch input::-webkit-inner-spin-button {
  appearance: none;
}

.presets {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
}

.presets button {
  min-width: 56px;
  min-height: 44px;
  border-radius: 22px;
  background: #ffc95c;
}

.presets button[aria-pressed='true'] {
  background: var(--ink);
  color: #fff;
}

label {
  display: flex;
  gap: 10px;
  align-items: center;
  min-height: 44px;
}

label input {
  width: 22px;
  height: 22px;
  accent-color: var(--ink);
}

.players {
  display: grid;
  gap: 8px;
  width: 100%;
  max-width: 440px;
}

.player {
  display: flex;
  padding: 4px;
  border-radius: 14px;
}

.player button {
  display: grid;
  flex: none;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border-radius: 10px;
  background: none;
}

.player svg {
  width: 26px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.player input {
  flex: 1;
  padding: 0 6px;
  border: 0;
  background: none;
  font-size: 19px;
  font-weight: 600;
}

.player :focus-visible {
  outline-offset: -3px;
}

.add {
  min-height: 48px;
  border: 2px dashed;
  border-radius: 14px;
  background: none;
}

p {
  margin: 4px 0;
  text-align: center;
}

.start {
  position: sticky;
  bottom: calc(14px + env(safe-area-inset-bottom));
  background: var(--ink);
  color: #fff;
  box-shadow: 0 0 0 8px var(--amber);
}

@media (min-width: 680px) {
  main {
    grid-template-columns: 1fr 1fr;
    align-items: center;
  }

  h1 {
    grid-column: 1 / -1;
  }
}
</style>
