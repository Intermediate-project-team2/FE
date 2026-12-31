import type { TextRange } from './find-text'

/** 위치가 있는 글자 조각. pdf.js text item의 `transform`(a b c d e f), 폭, 높이(PDF 단위) */
export type PositionedPiece = { str: string; transform: number[]; width: number; height: number }

/** PDF 좌표(배율 1)의 사각형. y는 아래에서 위로 잰 아래쪽 변이다 */
export type PdfRect = { x: number; y: number; width: number; height: number }

/** 기준선 아래로 내려가는 획(ㄱ, g 등)을 덮으려고 글꼴 높이의 이만큼 아래부터 칠한다 */
const DESCENT = 0.2

/** 넓은 글자: 한글, 한자, 가나, CJK 기호(U+3000–U+303F), 전각(U+FF00–U+FFEF) */
const WIDE =
  /[\p{Script=Hangul}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u{3000}-\u{303f}\u{ff00}-\u{ffef}]/u
/** 빈칸으로 그려지는 글자: 띄어쓰기, 제어 문자(pdf.js가 빈칸 글리프를 널 문자로 뽑음), 개인 영역 문자 */
const BLANK = /[\s\p{Cc}\p{Co}]/u
const NARROW = /[\p{L}\p{N}]/u

/**
 * 글자 하나의 폭 비율 (리뷰 26 발견 3). 글꼴의 실제 글리프 폭은 알 수 없어서 종류로 어림한다.
 * 한 조각 안에서 비율대로 나누므로 조각의 시작·끝은 늘 정확하고, 안쪽만 어림이다.
 */
function charWeight(char: string) {
  // 백분율 정수라 합이 정확하다 (0.55 같은 소수를 더하면 오차가 쌓인다)
  if (WIDE.test(char)) return 100
  if (BLANK.test(char)) return 30
  if (NARROW.test(char)) return 55
  return 50
}

/** str의 UTF-16 위치마다 그 앞 글자들의 폭 비율 합 (길이 str.length + 1) */
function prefixWeights(str: string) {
  const prefix = new Array<number>(str.length + 1).fill(0)
  let index = 0
  for (const char of str) {
    const before = prefix[index]!
    const after = before + charWeight(char)
    // 서로게이트 쌍이면 가운데 위치도 앞 글자 시작으로 둔다
    for (let i = 1; i < char.length; i += 1) prefix[index + i] = before
    index += char.length
    prefix[index] = after
  }
  return prefix
}

/**
 * 찾은 글자 범위를 PDF 좌표의 사각형으로 바꾼다 (phase 26). 조각 안은 글자 종류별 폭 비율(`charWeight`)로 자른다.
 * 가로쓰기만 본다(transform의 e, f가 기준선 시작점). 조각 높이가 0이면 transform의 세로 배율(글꼴 크기)을 쓴다.
 */
export function textRects(items: readonly PositionedPiece[], ranges: readonly TextRange[]) {
  const rects: PdfRect[] = []
  for (const { item, start, end } of ranges) {
    const piece = items[item]
    if (piece === undefined || piece.str.length === 0 || end <= start) continue
    const [, , c = 0, d = 0, x = 0, y = 0] = piece.transform
    const height = piece.height || Math.hypot(c, d)
    const prefix = prefixWeights(piece.str)
    const total = prefix[piece.str.length]!
    const weightAt = (index: number) => prefix[Math.min(index, piece.str.length)]!
    rects.push({
      x: x + (piece.width * weightAt(start)) / total,
      y: y - height * DESCENT,
      width: (piece.width * (weightAt(end) - weightAt(start))) / total,
      height: height * (1 + DESCENT),
    })
  }
  return rects
}
