/** PDF 글자 조각. pdf.js text content의 item 중 글자(`str`)만 쓴다 */
export type TextPiece = { str: string }

/** 조각 `item`의 글자(`str`) 안 [start, end) */
export type TextRange = { item: number; start: number; end: number }

/** 정규화한 글자 한 자와 그 글자가 온 조각·위치 */
type Indexed = { text: string; origin: { item: number; index: number }[] }

/** 표의 행 인용문의 칸 나눔. BE가 표를 `| 칸 | 칸 |`으로 바꿔 둔다 */
const CELL_SEPARATOR = '|'
const LINE_BREAK_TAG = /<br\s*\/?>/gi
/** 인용문 맨 앞의 기호(❍ ○ □ • - 등 글자·숫자가 아닌 것). PDF에서는 다른 글리프로 뽑히기도 한다 */
const LEADING_SYMBOLS = /^[^\p{L}\p{N}]+/u

/**
 * 비교하지 않는 글자: 띄어쓰기·줄바꿈, 제어 문자, 개인 영역 문자(U+E000–U+F8FF).
 * 한글 문서를 바꾼 PDF는 빈칸 글리프를 pdf.js가 널 문자(U+0000)나 개인 영역 문자(U+F000)로 뽑는다.
 * 화면에는 빈칸이다 (리뷰 26 발견 1).
 */
const IGNORED = /[\s\p{Cc}\p{Co}]+/gu

/** 비교용 글자: NFKC로 맞추고 비교하지 않는 글자를 모두 뺀다 */
function normalize(text: string) {
  return text.normalize('NFKC').replace(IGNORED, '')
}

/** 조각들을 정규화해 이어 붙이고, 정규화한 글자마다 원래 조각·위치를 적어 둔다 */
function indexPieces(items: readonly TextPiece[]): Indexed {
  let text = ''
  const origin: Indexed['origin'] = []
  items.forEach((piece, item) => {
    // for…of는 코드 포인트 단위라, str 안 위치(UTF-16)는 글자 길이만큼 따로 센다
    let index = 0
    for (const char of piece.str) {
      for (const out of normalize(char)) {
        text += out
        for (let i = 0; i < out.length; i += 1) origin.push({ item, index })
      }
      index += char.length
    }
  })
  return { text, origin }
}

/**
 * 정규화한 글자 [from, to)를 조각별 범위로 바꾼다. 같은 조각의 글자는 한 범위로 합친다
 * (사이에 지운 띄어쓰기가 있어도 그 띄어쓰기까지 칠한다).
 */
function toRanges(indexed: Indexed, items: readonly TextPiece[], from: number, to: number) {
  const ranges: TextRange[] = []
  for (let i = from; i < to; i += 1) {
    const { item, index } = indexed.origin[i]!
    const charEnd = index + (items[item]!.str.codePointAt(index)! > 0xffff ? 2 : 1)
    const last = ranges.at(-1)
    if (last !== undefined && last.item === item) {
      last.end = Math.max(last.end, charEnd)
    } else {
      ranges.push({ item, start: index, end: charEnd })
    }
  }
  return ranges
}

/** 정규화한 글에서 needle을 from 뒤로 찾는다. 찾으면 [시작, 끝) */
function locate(indexed: Indexed, needle: string, from = 0): [number, number] | null {
  if (needle === '') return null
  const at = indexed.text.indexOf(needle, from)
  return at < 0 ? null : [at, at + needle.length]
}

/** 표의 행: 칸마다 앞 칸 뒤에서 찾는다. `<br>`은 지우고, 이웃한 같은 칸(병합 칸 반복)과 빈 칸은 하나로·빼고 */
function findCells(indexed: Indexed, items: readonly TextPiece[], quote: string) {
  const cells = quote
    .split(CELL_SEPARATOR)
    .map((cell) => cell.replace(LINE_BREAK_TAG, '').trim())
    .filter(
      (cell, i, all) => normalize(cell) !== '' && normalize(cell) !== normalize(all[i - 1] ?? ''),
    )
  const ranges: TextRange[] = []
  let from = 0
  for (const cell of cells) {
    // 칸도 맨 앞 기호(• 등)가 PDF에서 다른 글리프로 뽑힐 수 있다. 기호뿐인 칸(■)은 떼면 비어 찾지 않는다
    const found =
      locate(indexed, normalize(cell), from) ??
      locate(indexed, normalize(cell.replace(LEADING_SYMBOLS, '')), from)
    if (found === null) continue
    ranges.push(...toRanges(indexed, items, found[0], found[1]))
    from = found[1]
  }
  return ranges
}

/**
 * PDF 글자 조각에서 인용문(quote)이 있는 글자 범위를 찾는다 (phase 26). 띄어쓰기와 NFKC 차이는 무시하고,
 * 같은 글이 여러 번 나오면 처음 나온 곳이다. 그대로 없으면 맨 앞 기호를 떼고 다시 찾는다.
 * 인용문에 `|`가 있으면 표의 행으로 보고 칸마다 찾는다(찾은 칸만). 없으면 빈 배열.
 */
export function findTextRanges(items: readonly TextPiece[], quote: string): TextRange[] {
  const indexed = indexPieces(items)
  if (quote.includes(CELL_SEPARATOR)) return findCells(indexed, items, quote)

  const found =
    locate(indexed, normalize(quote)) ??
    locate(indexed, normalize(quote.trim().replace(LEADING_SYMBOLS, '')))
  return found === null ? [] : toRanges(indexed, items, found[0], found[1])
}
