import { describe, expect, it } from 'vitest'

import { textRects } from './text-rects'

// phase 26: 찾은 글자 범위를 PDF 좌표(배율 1, y는 아래에서 위로)의 사각형으로 바꾼다.
// 조각의 글자는 같은 폭이라고 보고 글자 수 비율로 자른다. 위아래는 글꼴 높이보다 조금 넓게(아래 20%, 위 0%)
const item = (str: string, x: number, y: number, width: number, height: number) => ({
  str,
  transform: [height, 0, 0, height, x, y],
  width,
  height,
})

describe('textRects', () => {
  it('조각 전체: 조각의 x, 폭, 기준선보다 글꼴 높이의 20% 아래부터 1.2배 높이', () => {
    expect(textRects([item('abcd', 100, 700, 40, 10)], [{ item: 0, start: 0, end: 4 }])).toEqual([
      { x: 100, y: 698, width: 40, height: 12 },
    ])
  })

  it('조각 일부: 글자 수 비율로 자른다', () => {
    expect(textRects([item('abcd', 100, 700, 40, 10)], [{ item: 0, start: 1, end: 3 }])).toEqual([
      { x: 110, y: 698, width: 20, height: 12 },
    ])
  })

  it('범위마다 사각형 하나, 범위 순서대로', () => {
    const items = [item('가나', 50, 500, 20, 10), item('다라마', 50, 480, 30, 10)]
    expect(
      textRects(items, [
        { item: 0, start: 0, end: 2 },
        { item: 1, start: 0, end: 1 },
      ]),
    ).toEqual([
      { x: 50, y: 498, width: 20, height: 12 },
      { x: 50, y: 478, width: 10, height: 12 },
    ])
  })

  it('조각 높이가 0이면 글꼴 크기(transform의 세로 배율)를 쓴다', () => {
    const zeroHeight = { str: 'ab', transform: [12, 0, 0, 12, 10, 100], width: 20, height: 0 }
    expect(textRects([zeroHeight], [{ item: 0, start: 0, end: 2 }])).toEqual([
      { x: 10, y: expect.closeTo(97.6), width: 20, height: expect.closeTo(14.4) },
    ])
  })

  it('없는 조각, 빈 범위, 빈 글자 조각은 건너뛴다', () => {
    const items = [item('', 0, 0, 0, 10), item('ab', 0, 0, 20, 10)]
    expect(
      textRects(items, [
        { item: 0, start: 0, end: 0 },
        { item: 1, start: 1, end: 1 },
        { item: 5, start: 0, end: 1 },
      ]),
    ).toEqual([])
  })
})
