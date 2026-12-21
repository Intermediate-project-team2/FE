/** 공고 기본 정보(계약 10번)를 화면 글자로 바꾼다 (phase 13). 형식이 다르면 받은 글자를 그대로 보인다. */

const won = new Intl.NumberFormat('ko-KR')

/** 원 단위 정수 → `350,000,000원`. VAT 포함 여부를 알면 `(VAT 포함)`·`(VAT 별도)`를 붙인다 (계약 v6 `vat_included`) */
export function formatBudget(budget: number, vatIncluded: boolean | null = null) {
  const amount = `${won.format(budget)}원`
  if (vatIncluded === null) return amount
  return `${amount} (VAT ${vatIncluded ? '포함' : '별도'})`
}

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/
const DATE_TIME = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})?$/
const KST = '+09:00'

/** 달력에 있는 날이면 [년, 월, 일] */
function parseDate(value: string) {
  const match = DATE.exec(value)
  if (!match) return null
  const [year, month, day] = match.slice(1).map(Number) as [number, number, number]
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null
  return [year, month, day] as const
}

const dateText = ([year, month, day]: readonly [number, number, number]) =>
  `${year}년 ${month}월 ${day}일`

/** `YYYY-MM-DD` → `2026년 12월 1일` */
export function formatDate(value: string) {
  const date = parseDate(value)
  return date ? dateText(date) : value
}

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * 마감. 시각이 있으면 `2027년 1월 5일 17:00`, 날짜만이면 `2027년 1월 5일`(계약 Case 2).
 * 시각은 KST로 보인다. 오프셋이 없으면 KST로 보고, 다른 오프셋이면 KST로 바꾼다(브라우저 시간대와 상관없다).
 */
export function formatDeadline(value: string) {
  if (DATE.test(value)) return formatDate(value)

  const match = DATE_TIME.exec(value)
  if (!match) return value
  const [, day = '', hour = '', minute = '', second = '00', offset = KST] = match
  if (!parseDate(day) || Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59) {
    return value
  }

  // KST로 옮긴 시각을 UTC 칸으로 읽는다
  const instant = Date.parse(`${day}T${hour}:${minute}:${second}${offset}`)
  const kst = new Date(instant + 9 * 60 * 60 * 1000)
  const date = [kst.getUTCFullYear(), kst.getUTCMonth() + 1, kst.getUTCDate()] as const
  return `${dateText(date)} ${pad(kst.getUTCHours())}:${pad(kst.getUTCMinutes())}`
}
