import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'

import { ApiError } from '@/shared/api'

const RETRYABLE_4XX = [408, 429]

/** 다시 요청해도 결과가 같은 에러 */
function isFinalError(error: unknown) {
  return (
    error instanceof ApiError &&
    error.status >= 400 &&
    error.status < 500 &&
    !RETRYABLE_4XX.includes(error.status)
  )
}

/** 요청이 실패할 때마다 부르는 처리. 라우터가 만들어진 뒤 로그인 풀림 처리를 단다 (phase 11, `router.tsx`) */
let onRequestError: (error: unknown) => void = () => {}

export function setRequestErrorHandler(handler: (error: unknown) => void) {
  onRequestError = handler
}

export const queryClient = new QueryClient({
  // 쿼리·뮤테이션 어느 쪽이 실패해도(대화 불러오기, 질문 보내기 등) 로그인이 풀렸는지 본다.
  queryCache: new QueryCache({ onError: (error) => onRequestError(error) }),
  mutationCache: new MutationCache({ onError: (error) => onRequestError(error) }),
  defaultOptions: {
    queries: {
      // 같은 데이터를 짧은 시간 안에 다시 요청하지 않도록 30초간 신선한 것으로 본다.
      staleTime: 30_000,
      // 4xx(로그인 필요, 없음 등)는 다시 요청해도 같으므로 바로 보여 준다.
      // 서버 에러, 네트워크 에러, 408(시간 초과)·429(요청 과다)만 한 번 더 시도한다.
      retry: (failureCount, error) => failureCount < 1 && !isFinalError(error),
      refetchOnWindowFocus: false,
    },
  },
})
