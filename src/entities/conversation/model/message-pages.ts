import type { InfiniteData } from '@tanstack/react-query'

import type { Message, MessagePage } from './types'

/**
 * 대화 메시지 캐시 (계약 9번, phase 10). 첫 페이지가 최신이고 뒤로 갈수록 오래됐다. 페이지 안은 오래된 순.
 * `pageParams`는 각 페이지를 받을 때 보낸 `before`다(첫 페이지는 없음). 화면은 쓰지 않아 `unknown`으로 둔다
 * (`useInfiniteQuery`에 옵션을 더하면 그 타입이 `unknown`이 된다).
 */
export type MessagePages = InfiniteData<MessagePage>

const EMPTY_PAGE: MessagePage = { messages: [], hasMore: false, isAnswering: false }

/** 받은 페이지들을 오래된 순 한 줄로 편다 (오래된 페이지가 앞) */
export function pagesToMessages(data: MessagePages): Message[] {
  return [...data.pages].reverse().flatMap((page) => page.messages)
}

/** 마지막 질문의 답변을 만드는 중인지. 최신 페이지(첫 페이지)의 `is_answering`이다 */
export function isAnsweringNow(data: MessagePages | undefined) {
  return data?.pages[0]?.isAnswering ?? false
}

/**
 * 최신 페이지만 고친다. 질문 보내기가 새 질문과 답을 붙일 때 쓴다. 오래된 페이지는 그대로 둔다.
 * 캐시가 비어 있으면(새 대화) 빈 최신 페이지 하나에서 시작한다.
 */
export function updateLatestPage(
  data: MessagePages | undefined,
  update: (page: MessagePage) => MessagePage,
): MessagePages {
  if (data === undefined || data.pages.length === 0) {
    return { pages: [update(EMPTY_PAGE)], pageParams: [undefined] }
  }
  const [latest, ...older] = data.pages
  return { pages: [update(latest!), ...older], pageParams: data.pageParams }
}
