/**
 * 출처 패널의 "공고 요약 보기"가 기록(`state`)에 남기는 표시 (phase 13). 돌아갈 대화 주소(경로와 `?source=`)를 담는다.
 * 공고 화면은 이 주소로 "대화로 돌아가기" 링크를 둔다. 주소로 바로 열었으면 돌아갈 대화가 없어서 두지 않는다.
 */
export function conversationState(href: string) {
  return { fromConversation: href }
}

/**
 * 공고 화면을 연 대화 주소. 출처 패널에서 오지 않았으면 null이다.
 * 기록은 앱 밖에서도 바꿀 수 있어서 앱 안 경로(`/`로 시작하고 `//`가 아님)만 믿는다.
 */
export function conversationHref(state: unknown) {
  if (typeof state !== 'object' || state === null || !('fromConversation' in state)) return null
  const href = state.fromConversation
  if (typeof href !== 'string' || !href.startsWith('/') || href.startsWith('//')) return null
  return href
}
