import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useElapsedSeconds } from './use-elapsed-seconds'

const START = Date.parse('2026-12-30T10:00:00+09:00')

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(START)
})
afterEach(() => {
  vi.useRealTimers()
})

describe('useElapsedSeconds', () => {
  it('시작 시각부터 지난 초를 1초마다 다시 센다', () => {
    const { result } = renderHook(() => useElapsedSeconds(START))
    expect(result.current).toBe(0)

    act(() => vi.advanceTimersByTime(1000))
    expect(result.current).toBe(1)

    act(() => vi.advanceTimersByTime(11_500))
    expect(result.current).toBe(12)
  })

  it('지난 시각(새로고침 뒤 질문 시각)에서 시작해도 그때부터 센다', () => {
    const { result } = renderHook(() => useElapsedSeconds(START - 42_000))

    expect(result.current).toBe(42)
  })

  it('시작 시각이 없으면 null이고 타이머를 두지 않는다', () => {
    const { result } = renderHook(() => useElapsedSeconds(null))

    expect(result.current).toBeNull()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('시계가 시작보다 앞이면 0이다', () => {
    const { result } = renderHook(() => useElapsedSeconds(START + 5_000))

    expect(result.current).toBe(0)
  })

  it('다 쓰면 타이머를 치운다', () => {
    const { unmount } = renderHook(() => useElapsedSeconds(START))
    expect(vi.getTimerCount()).toBeGreaterThan(0)

    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
