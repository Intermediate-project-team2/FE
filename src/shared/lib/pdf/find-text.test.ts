import { describe, expect, it } from 'vitest'

import { findTextRanges } from './find-text'

// phase 26: PDF 글자 조각(pdf.js text content의 item)에서 인용문(quote)이 있는 글자 범위를 찾는다.
// 범위는 조각 번호와 그 조각 글자(str) 안의 [start, end)다.
const items = (...strs: string[]) => strs.map((str) => ({ str }))

describe('findTextRanges', () => {
  it('띄어쓰기가 달라도 찾는다. 범위는 띄어쓰기를 뺀 첫 글자부터 마지막 글자까지다', () => {
    const str = '가. 사업예산 : 350,000,000원  '
    expect(findTextRanges(items(str), '사업예산: 350,000,000원')).toEqual([
      { item: 0, start: str.indexOf('사업예산'), end: str.indexOf('원') + 1 },
    ])
  })

  it('여러 조각에 걸친 인용문은 조각마다 범위를 돌려준다', () => {
    expect(
      findTextRanges(
        items('1. 개요', '사업예산:', '350,000,000원', '(VAT 포함)', '다음 줄'),
        '사업예산: 350,000,000원 (VAT 포함)',
      ),
    ).toEqual([
      { item: 1, start: 0, end: 5 },
      { item: 2, start: 0, end: 12 },
      { item: 3, start: 0, end: 8 },
    ])
  })

  it('조각 가운데에서 끝나면 그 글자까지만', () => {
    expect(findTextRanges(items('앞 글 사업예산: 3억 원 그리고 뒤'), '사업예산: 3억 원')).toEqual([
      { item: 0, start: 4, end: 14 },
    ])
  })

  // 리뷰 26 발견 1: 한글 문서 변환 PDF는 빈칸을 개인 영역 문자(U+F000 등)로 뽑는다. 화면에는 빈칸이라 띄어쓰기처럼 뺀다
  it('개인 영역 문자(U+E000–U+F8FF)는 띄어쓰기처럼 빼고 찾는다', () => {
    const str = '\u{f000}\u{f000}* 실적대상: 4년제\u{f000}\u{f000}단일건'
    expect(findTextRanges(items(str), '* 실적대상 : 4년제 단일건')).toEqual([
      { item: 0, start: 2, end: str.length },
    ])
  })

  // 실제 R030 30쪽: pdf.js가 빈칸 글리프를 널 문자로 뽑는다 ("\u0000 *\u0000 실적대상 :\u0000 4년제")
  it('제어 문자(널 문자 등)도 띄어쓰기처럼 빼고 찾는다', () => {
    const str = '\u0000 *\u0000 실적대상 :\u0000 4년제\u0000 \u0000 단일건'
    expect(findTextRanges(items(str), '* 실적대상 : 4년제 단일건')).toEqual([
      { item: 0, start: 2, end: str.length },
    ])
  })

  it('NFKC로 맞춘다 (전각 괄호·숫자)', () => {
    const str = '｢벤처확인｣ 시스템 ３５０'
    expect(findTextRanges(items(str), '「벤처확인」 시스템 350')).toEqual([
      { item: 0, start: 0, end: str.length },
    ])
  })

  it('같은 글이 여러 번 나오면 처음 나온 곳이다', () => {
    expect(findTextRanges(items('예산 표', '예산'), '예산')).toEqual([
      { item: 0, start: 0, end: 2 },
    ])
  })

  it('없으면 빈 배열', () => {
    expect(findTextRanges(items('사업기간: 8개월'), '사업예산')).toEqual([])
  })

  it('인용문이 비었거나 띄어쓰기뿐이면 빈 배열', () => {
    expect(findTextRanges(items('아무 글'), '')).toEqual([])
    expect(findTextRanges(items('아무 글'), '  \n ')).toEqual([])
  })

  it('맨 앞 기호가 PDF 글자와 달라도 떼고 찾는다', () => {
    const str = '• 제안서를 작성하는데 소요되는 비용은 제안사가 부담'
    expect(
      findTextRanges(items(str), '❍ 제안서를 작성하는데 소요되는 비용은 제안사가 부담'),
    ).toEqual([{ item: 0, start: str.indexOf('제안서'), end: str.length }])
  })

  it('기호가 PDF에도 같게 있으면 기호부터 칠한다', () => {
    const str = '□ 본 사업은 하도급을 불허함'
    expect(findTextRanges(items(str), '□ 본 사업은 하도급을 불허함')).toEqual([
      { item: 0, start: 0, end: str.length },
    ])
  })

  describe('표의 행 (BE가 `| 칸 | 칸 |`으로 바꾼 인용문)', () => {
    it('칸마다 순서대로 찾는다', () => {
      expect(
        findTextRanges(items('구 분', '항 목', '적용', '비고'), '| 구 분 | 항 목 | 적용 |'),
      ).toEqual([
        { item: 0, start: 0, end: 3 },
        { item: 1, start: 0, end: 3 },
        { item: 2, start: 0, end: 2 },
      ])
    })

    it('이웃한 같은 칸(병합 칸 반복)은 한 번만 찾는다', () => {
      expect(
        findTextRanges(
          items('요구사항 분류', '컨설팅 요구사항'),
          '| 요구사항 분류 | 요구사항 분류 | 컨설팅 요구사항 |',
        ),
      ).toEqual([
        { item: 0, start: 0, end: 7 },
        { item: 1, start: 0, end: 8 },
      ])
    })

    it('`<br>`은 지우고 찾는다', () => {
      expect(findTextRanges(items('미적용'), '| 미<br>적용 |')).toEqual([
        { item: 0, start: 0, end: 3 },
      ])
    })

    it('찾지 못한 칸은 건너뛰고 찾은 칸만 돌려준다. 빈 칸은 무시한다', () => {
      expect(
        findTextRanges(items('회 사 명', '대 표 자'), '| 회사명 | | 없는 칸 | 대표자 |'),
      ).toEqual([
        { item: 0, start: 0, end: 5 },
        { item: 1, start: 0, end: 5 },
      ])
    })

    it('다음 칸은 앞 칸을 찾은 곳 뒤에서 찾는다', () => {
      expect(findTextRanges(items('O', '데이터베이스', 'O'), '| 데이터베이스 | O |')).toEqual([
        { item: 1, start: 0, end: 6 },
        { item: 2, start: 0, end: 1 },
      ])
    })

    // 실제 R004 6쪽: 칸의 "•"가 PDF에서는 Wingdings 글리프 "Ÿ"로 뽑힌다. 기호만 있는 칸(■)은 떼면 비어 건너뛴다
    it('칸 맨 앞 기호가 PDF 글자와 달라도 떼고 찾는다', () => {
      expect(
        findTextRanges(
          items('Ÿ', '국내외 분야별 운영 사례 조사'),
          '| | • 국내외 분야별 운영 사례 조사 | | ■ | ■ |',
        ),
      ).toEqual([{ item: 1, start: 0, end: 16 }])
    })

    it('한 칸도 찾지 못하면 빈 배열', () => {
      expect(findTextRanges(items('다른 글'), '| 가 | 나 |')).toEqual([])
    })
  })
})
