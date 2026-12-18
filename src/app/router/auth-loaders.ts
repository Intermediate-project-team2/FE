import type { QueryClient } from '@tanstack/react-query'
import { redirect, type LoaderFunctionArgs } from 'react-router'

import { sessionQuery } from '@/entities/session'
import { routes } from '@/shared/config'
import { safeNextPath } from '@/shared/lib/url'

/**
 * 앱 화면(사이드바 레이아웃)의 loader (phase 11). 계약 4번으로 로그인을 확인하고, 하지 않았으면 가려던 주소를
 * `next`로 달아 로그인 화면으로 보낸다. 한 번 확인한 계정은 캐시에 남아 화면을 옮길 때마다 묻지 않는다.
 */
export function requireSession(queryClient: QueryClient) {
  return async ({ request }: LoaderFunctionArgs) => {
    if (await queryClient.ensureQueryData(sessionQuery())) return null
    const url = new URL(request.url)
    throw redirect(routes.login(url.pathname + url.search))
  }
}

/** 로그인 화면의 loader. 이미 로그인했으면 `next`(앱 안 경로만, 아니면 첫 화면)로 보낸다 */
export function guestOnly(queryClient: QueryClient) {
  return async ({ request }: LoaderFunctionArgs) => {
    if (!(await queryClient.ensureQueryData(sessionQuery()))) return null
    throw redirect(safeNextPath(new URL(request.url).searchParams.get('next')))
  }
}
