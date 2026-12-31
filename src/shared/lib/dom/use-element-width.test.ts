import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useElementWidth } from './use-element-width'

// phase 26: 요소의 폭(CSS px)을 ResizeObserver로 따라간다. PDF 쪽을 패널 폭에 맞춰 그릴 때 쓴다.
type Callback = (entries: { contentRect: { width: number } }[]) => void

function stubResizeObserver() {
  const observers: {
    callback: Callback
    observe: ReturnType<typeof vi.fn>
    disconnect: ReturnType<typeof vi.fn>
  }[] = []
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = vi.fn()
      disconnect = vi.fn()
      constructor(callback: Callback) {
        observers.push({ callback, observe: this.observe, disconnect: this.disconnect })
      }
    },
  )
  return observers
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useElementWidth', () => {
  it('요소를 붙이기 전에는 undefined', () => {
    stubResizeObserver()
    const { result } = renderHook(() => useElementWidth())
    expect(result.current[1]).toBeUndefined()
  })

  it('요소를 붙이면 지켜보고, 크기가 바뀌면 폭을 돌려준다', () => {
    const observers = stubResizeObserver()
    const { result } = renderHook(() => useElementWidth())
    const element = document.createElement('div')

    act(() => result.current[0](element))
    expect(observers[0]!.observe).toHaveBeenCalledWith(element)

    act(() => observers[0]!.callback([{ contentRect: { width: 320 } }]))
    expect(result.current[1]).toBe(320)
  })

  it('요소를 떼거나 화면을 떠나면 그만 지켜본다', () => {
    const observers = stubResizeObserver()
    const { result, unmount } = renderHook(() => useElementWidth())

    act(() => result.current[0](document.createElement('div')))
    unmount()

    expect(observers[0]!.disconnect).toHaveBeenCalled()
  })
})
