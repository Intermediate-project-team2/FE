/**
 * 긴 글을 제목으로 줄인다. 줄바꿈·연속 공백은 공백 하나로 바꾸고, `max`자를 넘으면 자르고 "…"를 붙인다.
 * 자른 끝이 공백이면 지우고 붙인다("입찰 …"이 아니라 "입찰…", 리뷰 20).
 * 탭 제목·대화 화면 h1·사이드바 대화 제목이 같이 쓴다. BE는 대화 제목으로 첫 질문 전체를 주고(API 계약 8번, BE #38)
 * 줄이는 것은 FE가 한다 (phase 20).
 */
export function shortTitle(text: string, max = 30) {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > max ? `${flat.slice(0, max).trimEnd()}…` : flat
}
