import { describe, expect, it } from 'vitest'

import { safeNextPath } from './safe-next-path'

// 로그인한 뒤 돌아갈 주소(`/login?next=`). 앱 안 경로만 따른다 (열린 리다이렉트 막기, phase 11).
describe('safeNextPath', () => {
  it('앱 안 경로는 쿼리·해시까지 그대로 둔다', () => {
    expect(safeNextPath('/conversations/c_1')).toBe('/conversations/c_1')
    expect(safeNextPath('/conversations/c_1?source=m_2%3A1')).toBe(
      '/conversations/c_1?source=m_2%3A1',
    )
    expect(safeNextPath('/conversations/c_1#top')).toBe('/conversations/c_1#top')
    expect(safeNextPath('/')).toBe('/')
    // 인코딩된 빗금은 경로 글자일 뿐이라 같은 출처다
    expect(safeNextPath('/%2F%2Fevil.example')).toBe('/%2F%2Fevil.example')
  })

  it('없거나 빈 값이면 첫 화면이다', () => {
    expect(safeNextPath(null)).toBe('/')
    expect(safeNextPath(undefined)).toBe('/')
    expect(safeNextPath('')).toBe('/')
  })

  it('다른 출처로 가는 값은 첫 화면이다', () => {
    for (const value of [
      'https://evil.example/',
      '//evil.example/path',
      '/\\evil.example',
      '\\\\evil.example',
      'javascript:alert(1)',
      'conversations/c_1',
      ' /conversations/c_1',
    ]) {
      expect(safeNextPath(value), value).toBe('/')
    }
  })

  it('로그인 화면으로 돌아가는 값은 첫 화면이다 (로그인 뒤 다시 로그인 화면이 되지 않게)', () => {
    expect(safeNextPath('/login')).toBe('/')
    expect(safeNextPath('/login?next=%2F')).toBe('/')
  })
})
