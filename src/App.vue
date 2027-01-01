<script setup lang="ts">
import GameScreen from './components/GameScreen.vue'
import SetupScreen from './components/SetupScreen.vue'
import { useGameStore } from './store/use-game-time'

const game = useGameStore()
</script>

<template>
  <GameScreen v-if="game.isPlaying" />
  <SetupScreen v-else />
</template>
