import { ApiError } from './client'

export type ErrorDescription = {
  title: string
  description?: string
  /** 다시 시도하면 나아질 수 있는 에러인지 */
  retryable: boolean
}

/**
 * 화면이 정하는 에러 제목. 무엇을 불러오지 못했는지 조사까지 붙은 완성 문장으로 준다 (디자인 시스템 4.5).
 * BE `message`는 무엇이 실패했는지 말하지 않을 수 있으므로 제목은 화면이 정한다.
 */
export type ErrorTitles = {
  /** 404 제목. 예: `게시글을 찾을 수 없습니다` */
  notFound?: string
  /** 그 밖 실패 제목. 예: `게시글을 불러오지 못했습니다` */
  failed: string
}

/**
 * 쿼리 에러를 화면에 보여 줄 문구로 바꾼다. BE 에러 형식은 `client.ts`의 `ApiErrorBody`.
 * 설명에는 `error.message`를 쓰지 않고 다음에 할 일을 적은 고정 문구를 쓴다.
 * BE 형식이 아닌 응답이면 `API 요청 실패 (500)` 같은 개발용 문장이 들어 있기 때문이다.
 * 예외는 BE 형식의 409·422다. 무엇이 잘못됐는지, 언제 되는지는 BE만 알아서 BE `message`를 설명으로 쓴다.
 */
export function describeError(error: unknown, titles?: ErrorTitles): ErrorDescription {
  if (error instanceof ApiError) {
    if (error.status === 401 && error.code === 'INVALID_CREDENTIALS') {
      // 로그인 폼의 계정 틀림. "로그인이 필요합니다"가 아니라 BE 문구를 보인다 (phase 11, 계약 2번 Case 2)
      return {
        title: titles?.failed ?? '로그인하지 못했습니다',
        description: error.message,
        retryable: false,
      }
    }
    if (error.status === 401) {
      return {
        title: '로그인이 필요합니다',
        description: '로그인한 뒤 다시 시도해 주세요.',
        retryable: false,
      }
    }
    if (error.status === 403) {
      return {
        title: '접근할 수 없습니다',
        description: '권한이 있는 계정으로 로그인했는지 확인해 주세요.',
        retryable: false,
      }
    }
    if (error.status === 404) {
      return {
        title: titles?.notFound ?? titles?.failed ?? '찾을 수 없습니다',
        description: '주소가 바뀌었거나 없어졌을 수 있습니다.',
        retryable: false,
      }
    }
    if (error.status === 409) {
      // 앞 질문에 답하는 중(CONVERSATION_BUSY). 지금 다시 보내도 같다. 언제 되는지는 BE 문구가 알린다 (phase 04).
      return {
        title: titles?.failed ?? '요청을 처리하지 못했습니다',
        description: error.code
          ? error.message
          : '앞 질문에 답하는 중입니다. 답이 끝난 뒤 다시 보내 주세요.',
        retryable: false,
      }
    }
    if (error.status === 422) {
      // 입력 문제(질문이 너무 김 등)는 BE만 이유를 안다. BE 형식일 때만 그 message를 쓴다.
      return {
        title: titles?.failed ?? '요청을 처리하지 못했습니다',
        description: error.code ? error.message : '입력한 내용을 확인해 주세요.',
        retryable: false,
      }
    }
    return {
      title: titles?.failed ?? '불러오지 못했습니다',
      description: '잠시 뒤 다시 시도해 주세요.',
      retryable: true,
    }
  }
  // fetch 자체가 실패하면(서버가 꺼져 있거나 네트워크가 끊김) TypeError가 난다.
  return {
    title: '서버에 연결하지 못했습니다',
    description: '잠시 뒤 다시 시도해 주세요.',
    retryable: true,
  }
}
