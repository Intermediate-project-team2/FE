import type { TextRange } from './find-text'

/** 위치가 있는 글자 조각. pdf.js text item의 `transform`(a b c d e f), 폭, 높이(PDF 단위) */
export type PositionedPiece = { str: string; transform: number[]; width: number; height: number }

/** PDF 좌표(배율 1)의 사각형. y는 아래에서 위로 잰 아래쪽 변이다 */
export type PdfRect = { x: number; y: number; width: number; height: number }

/** 기준선 아래로 내려가는 획(ㄱ, g 등)을 덮으려고 글꼴 높이의 이만큼 아래부터 칠한다 */
const DESCENT = 0.2

/**
 * 찾은 글자 범위를 PDF 좌표의 사각형으로 바꾼다 (phase 26). 조각 안의 글자는 폭이 같다고 보고 글자 수 비율로 자른다.
 * 가로쓰기만 본다(transform의 e, f가 기준선 시작점). 조각 높이가 0이면 transform의 세로 배율(글꼴 크기)을 쓴다.
 */
export function textRects(items: readonly PositionedPiece[], ranges: readonly TextRange[]) {
  const rects: PdfRect[] = []
  for (const { item, start, end } of ranges) {
    const piece = items[item]
    if (piece === undefined || piece.str.length === 0 || end <= start) continue
    const [, , c = 0, d = 0, x = 0, y = 0] = piece.transform
    const height = piece.height || Math.hypot(c, d)
    const charWidth = piece.width / piece.str.length
    rects.push({
      x: x + start * charWidth,
      y: y - height * DESCENT,
      width: (end - start) * charWidth,
      height: height * (1 + DESCENT),
    })
  }
  return rects
}
