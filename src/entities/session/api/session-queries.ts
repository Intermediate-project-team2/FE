import { queryOptions } from '@tanstack/react-query'

import { ApiError, apiClient } from '@/shared/api'

import type { Consultant, ConsultantDto, LoginInput } from '../model/types'

export const sessionKeys = {
  /** 로그인한 계정. 로그인하지 않았으면 null */
  me: () => ['session', 'me'] as const,
}

const toConsultant = (dto: ConsultantDto): Consultant => ({
  consultantId: dto.consultant_id,
  name: dto.name,
  email: dto.email,
})

/**
 * 로그인한 계정 (계약 4번 `GET /auth/me`, phase 11). 401(로그인 안 함)은 실패가 아니라 null이다.
 * 로그인이 풀리면 다른 요청의 401이 알려 주므로(`app/api/session-expiry.ts`) 다시 묻지 않는다.
 */
export const sessionQuery = () =>
  queryOptions({
    queryKey: sessionKeys.me(),
    queryFn: async (): Promise<Consultant | null> => {
      try {
        return toConsultant(await apiClient.get<ConsultantDto>('/auth/me'))
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null
        throw error
      }
    },
    staleTime: Infinity,
  })

/** 로그인 (계약 2번). 쿠키는 BE가 `Set-Cookie`로 준다. 계정이 틀리면 401 `INVALID_CREDENTIALS` */
export async function login(input: LoginInput) {
  return toConsultant(await apiClient.post<ConsultantDto>('/auth/login', input))
}

/**
 * 로그아웃 (계약 3번, 204). BE가 쿠키를 지운다.
 * 401(쿠키가 없거나 만료)은 이미 로그아웃된 것이라 실패로 보지 않는다 (계약 v5 3번 Case 2, phase 12).
 * 그래서 로그인 풀림 처리("풀렸습니다" 안내)를 타지 않고 로그아웃 성공 흐름으로 로그인 화면에 간다.
 */
export async function logout() {
  try {
    await apiClient.post<undefined>('/auth/logout')
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return
    throw error
  }
}
