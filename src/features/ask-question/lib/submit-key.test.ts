import { describe, expect, it } from 'vitest'

import { isSubmitKey } from './submit-key'

const key = (overrides: Partial<Parameters<typeof isSubmitKey>[0]> = {}) => ({
  key: 'Enter',
  shiftKey: false,
  isComposing: false,
  keyCode: 13,
  ...overrides,
})

describe('isSubmitKey', () => {
  it('Enter는 보낸다', () => {
    expect(isSubmitKey(key())).toBe(true)
  })

  it('Shift+Enter는 줄바꿈이라 보내지 않는다', () => {
    expect(isSubmitKey(key({ shiftKey: true }))).toBe(false)
  })

  it('한글 조합 중 Enter는 보내지 않는다 (조합을 끝내는 Enter)', () => {
    expect(isSubmitKey(key({ isComposing: true }))).toBe(false)
  })

  it('조합 중을 keyCode 229로만 알리는 브라우저(Safari)도 보내지 않는다', () => {
    expect(isSubmitKey(key({ keyCode: 229 }))).toBe(false)
  })

  it.each(['a', 'Tab', 'Escape'])('Enter가 아닌 키(%s)는 보내지 않는다', (name) => {
    expect(isSubmitKey(key({ key: name, keyCode: 0 }))).toBe(false)
  })
})
