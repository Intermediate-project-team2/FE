import { StrictMode } from 'react'
import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useObjectUrl } from './use-object-url'

// jsdom에는 URL.createObjectURL이 없다. 만들 때마다 번호가 오르는 가짜 주소를 준다.
const create = vi.fn<(blob: Blob) => string>()
const revoke = vi.fn<(url: string) => void>()

beforeEach(() => {
  let count = 0
  create.mockReset().mockImplementation(() => `blob:test/${++count}`)
  revoke.mockReset()
  vi.stubGlobal(
    'URL',
    class extends URL {
      static override createObjectURL = create
      static override revokeObjectURL = revoke
    },
  )
})

describe('useObjectUrl', () => {
  it('Blob이 없으면 주소도 없다', () => {
    const { result } = renderHook(() => useObjectUrl(undefined))

    expect(result.current).toBeUndefined()
    expect(create).not.toHaveBeenCalled()
  })

  it('Blob의 blob: 주소를 준다', () => {
    const blob = new Blob(['a'])
    const { result } = renderHook(() => useObjectUrl(blob))

    expect(result.current).toBe(create.mock.results.at(-1)?.value)
    expect(create).toHaveBeenLastCalledWith(blob)
  })

  it('Blob이 바뀌면 새 주소를 주고 앞 주소를 놓는다', () => {
    const { result, rerender } = renderHook(({ blob }) => useObjectUrl(blob), {
      initialProps: { blob: new Blob(['a']) },
    })
    const first = result.current

    rerender({ blob: new Blob(['b']) })

    expect(result.current).not.toBe(first)
    expect(result.current).toBe(create.mock.results.at(-1)?.value)
    expect(revoke).toHaveBeenCalledWith(first)
    expect(revoke).not.toHaveBeenCalledWith(result.current)
  })

  it('사라지면 주소를 놓는다', () => {
    const blob = new Blob(['a'])
    const { result, unmount } = renderHook(() => useObjectUrl(blob))
    const url = result.current

    unmount()

    expect(revoke).toHaveBeenCalledWith(url)
  })
  // 앱은 StrictMode로 돈다(main.tsx). 구독을 풀었다 다시 해도 쓰는 주소가 놓인 주소가 아니어야 한다
  it('StrictMode에서도 놓지 않은 주소를 준다', () => {
    const blob = new Blob(['a'])
    const { result } = renderHook(() => useObjectUrl(blob), { wrapper: StrictMode })

    expect(result.current).toMatch(/^blob:test\//)
    expect(revoke).not.toHaveBeenCalledWith(result.current)
  })
})
