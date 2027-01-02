import './assets/main.css'
import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from './App.vue'
import { loadSound } from './composables/use-sound'

loadSound()

const pinia = createPinia()
createApp(App).use(pinia).mount('#app')
