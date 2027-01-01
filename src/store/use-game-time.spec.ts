import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { playSound } from '../composables/use-sound'
import { COLORS } from './colors'
import { useGameStore } from './use-game-time'

vi.mock('../composables/use-sound', () => ({
  playSound: vi.fn(),
  stopSound: vi.fn(),
  unlockSound: vi.fn(),
}))

describe('useGameStore', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['setInterval', 'clearInterval', 'performance'],
    })
    vi.mocked(playSound).mockClear()
    setActivePinia(createPinia())
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('should pass the turn and restart the time on tap', () => {
    const game = useGameStore()
    game.startGame()
    vi.advanceTimersByTime(3000)
    game.tap()
    expect(game.currentIndex).toBe(1)
    expect(game.remaining).toBe(30000)
    vi.advanceTimersByTime(300)
    game.tap()
    expect(game.currentIndex).toBe(0)
  })

  it('should ignore bounces and taps while paused', () => {
    const game = useGameStore()
    game.startGame()
    vi.advanceTimersByTime(300)
    game.tap()
    vi.advanceTimersByTime(100)
    game.tap()
    expect(game.currentIndex).toBe(1)
    game.pause()
    vi.advanceTimersByTime(1000)
    game.tap()
    expect(game.currentIndex).toBe(1)
  })

  it('should play the alarm when time ends', () => {
    const game = useGameStore()
    game.setSeconds(1)
    game.startGame()
    vi.advanceTimersByTime(1000)
    expect(playSound).toHaveBeenCalledWith('end')
    expect(game.isFinished).toBe(true)
  })

  it('should reorder players and ignore moves out of range', () => {
    const game = useGameStore()
    game.addPlayer()
    const names = () => game.players.map(({ name }) => name.slice(-1)).join('')
    game.movePlayer(0, 2)
    expect(names()).toBe('231')
    game.movePlayer(2, 1)
    expect(names()).toBe('213')
    game.movePlayer(0, -1)
    game.movePlayer(2, 3)
    expect(names()).toBe('213')
  })

  it('should keep one color per player', () => {
    const game = useGameStore()
    const unique = () => new Set(game.players.map(({ color }) => color)).size
    game.changeColor(0)
    expect(unique()).toBe(2)
    for (let i = 0; i < 10; i++) game.addPlayer()
    expect(game.players.length).toBe(COLORS.length)
    game.changeColor(0)
    expect(unique()).toBe(COLORS.length)
  })
})
