import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { useDocumentTitle } from './use-document-title'

// phase 24: 서비스 이름은 JADU다 (임시 이름 team2에서 바꿈)
describe('useDocumentTitle', () => {
  it('제목이 있으면 `제목 · JADU`', () => {
    renderHook(() => useDocumentTitle('로그인'))
    expect(document.title).toBe('로그인 · JADU')
  })

  it('제목이 없으면(데이터를 받기 전) `JADU`', () => {
    renderHook(() => useDocumentTitle(undefined))
    expect(document.title).toBe('JADU')
  })

  it('제목이 바뀌면 따라 바뀐다', () => {
    const { rerender } = renderHook(({ title }) => useDocumentTitle(title), {
      initialProps: { title: 'a' as string | undefined },
    })
    rerender({ title: 'b' })
    expect(document.title).toBe('b · JADU')
  })
})
