import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import useTimer from './use-timer'

describe('useTimer', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['setInterval', 'clearInterval', 'performance'],
    })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('should start the timer', () => {
    const { start, remaining } = useTimer(10)
    start()
    vi.advanceTimersByTime(1000)
    expect(remaining.value).toBe(9000)
    vi.advanceTimersByTime(1000)
    expect(remaining.value).toBe(8000)
  })

  it('should stop the timer and resume where it was', () => {
    const { start, stop, remaining } = useTimer(10)
    start()
    vi.advanceTimersByTime(1000)
    stop()
    vi.advanceTimersByTime(5000)
    expect(remaining.value).toBe(9000)
    start()
    vi.advanceTimersByTime(1000)
    expect(remaining.value).toBe(8000)
  })

  it('should reset the timer', () => {
    const { start, reset, remaining, isRunning } = useTimer(10)
    start()
    vi.advanceTimersByTime(1000)
    reset()
    expect(remaining.value).toBe(10000)
    expect(isRunning.value).toBe(false)
  })

  it('should handle time end once', () => {
    const { start, onEndTime, isFinished } = useTimer(1)
    const callback = vi.fn()
    onEndTime(callback)
    start()
    vi.advanceTimersByTime(500)
    expect(callback).not.toHaveBeenCalled()
    vi.advanceTimersByTime(500)
    expect(callback).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(2000)
    expect(callback).toHaveBeenCalledTimes(1)
    expect(isFinished.value).toBe(true)
  })
})
