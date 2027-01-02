import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { syncCountdown } from '../composables/use-sound'
import { COLORS } from './colors'
import { useGameStore } from './use-game-time'

vi.mock('../composables/use-sound', () => ({
  syncCountdown: vi.fn(),
  stopSound: vi.fn(),
  releaseSound: vi.fn(),
  playVictory: vi.fn(),
  unlockSound: vi.fn(),
}))

describe('useGameStore', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'performance'],
    })
    vi.mocked(syncCountdown).mockClear()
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
    expect(syncCountdown).toHaveBeenLastCalledWith(0, true)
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

  it('should skip inactive players and keep at least one active', () => {
    const game = useGameStore()
    game.addPlayer()
    game.togglePlayer(0)
    game.startGame()
    expect(game.currentIndex).toBe(1)
    vi.advanceTimersByTime(300)
    game.tap()
    expect(game.currentIndex).toBe(2)
    vi.advanceTimersByTime(300)
    game.tap()
    expect(game.currentIndex).toBe(1)
    game.previousTurn()
    expect(game.currentIndex).toBe(2)
    game.togglePlayer(1)
    game.togglePlayer(2)
    expect(game.activeCount).toBe(1)
    game.removePlayer(2)
    expect(game.activeCount).toBe(1)
  })

  it('should pass the turn when the current player is deactivated', () => {
    const game = useGameStore()
    game.startGame()
    vi.advanceTimersByTime(5000)
    game.pause()
    game.togglePlayer(0)
    game.resume()
    expect(game.currentIndex).toBe(1)
    expect(game.remaining).toBe(30000)
    expect(game.isPaused).toBe(false)
  })

  it('should freeze the time while the screen is held', () => {
    const game = useGameStore()
    game.startGame()
    vi.advanceTimersByTime(1000)
    game.freeze()
    vi.advanceTimersByTime(2500)
    expect(game.remaining).toBe(29000)
    game.unfreeze()
    vi.advanceTimersByTime(1000)
    expect(game.remaining).toBe(28000)
    game.pause()
    game.unfreeze()
    vi.advanceTimersByTime(1000)
    expect(game.remaining).toBe(28000)
  })

  it('should count, undo and reset victories', () => {
    const game = useGameStore()
    game.startGame()
    vi.advanceTimersByTime(1000)
    game.win(0)
    expect(game.winnerIndex).toBe(0)
    game.tap()
    vi.advanceTimersByTime(60000)
    expect(game.currentIndex).toBe(0)
    expect(game.isFinished).toBe(false)
    game.playAgain()
    expect(game.winnerIndex).toBe(null)
    game.win(0)
    expect(game.players[0].wins).toBe(2)
    game.undoWin()
    expect(game.players[0].wins).toBe(1)
    expect(game.isPaused).toBe(true)
    game.resetWins()
    expect(game.players[0].wins).toBe(0)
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
