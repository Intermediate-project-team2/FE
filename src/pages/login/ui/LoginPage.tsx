import { useRef, useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocation, useNavigate, useSearchParams } from 'react-router'

import { login, sessionKeys } from '@/entities/session'
import { ApiError } from '@/shared/api'
import { isApiMocked } from '@/shared/config'
import { useDocumentTitle } from '@/shared/lib/dom'
import { safeNextPath } from '@/shared/lib/url'
import { BrandLogo } from '@/shared/ui/brand-logo'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { PageMain } from '@/shared/ui/page-main'

import { cameFromExpiredSession } from '../lib/expired-state'
import {
  EMPTY_FIELDS_MESSAGE,
  loginErrorMessage,
  missingFields,
  type LoginField,
} from '../lib/login-form'

const ERROR_ID = 'login-error'

/**
 * 로그인 화면 (phase 11). 사이드바 없이 가운데 폼만 둔다. 로그인하면 `next`(앱 안 경로만)로 돌아간다.
 * 로그인이 풀려서 왔으면 폼 위에 안내를 둔다. 목 API일 때만 목 계정을 알려 준다.
 */
export function LoginPage() {
  useDocumentTitle('로그인')
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [missing, setMissing] = useState<LoginField[]>([])

  const submit = useMutation({
    mutationFn: login,
    // 보낸 값(비밀번호)이 화면이 사라진 뒤 뮤테이션 캐시(메모리)에 남지 않게 바로 버린다 (리뷰 11 발견 1)
    gcTime: 0,
    onSuccess: (consultant) => {
      // 앞 계정의 대화가 남지 않게 비우고, 로그인한 계정을 넣은 뒤 돌아간다. 뒤로 가기로 이 화면에 오지 않게 바꾼다.
      queryClient.removeQueries()
      queryClient.setQueryData(sessionKeys.me(), consultant)
      void navigate(safeNextPath(searchParams.get('next')), { replace: true })
    },
    onError: (error) => {
      // 계정이 틀리면 비밀번호를 다시 쓰게 한다. 서버 오류면 그대로 두고 다시 누르게 한다.
      if (error instanceof ApiError && error.code === 'INVALID_CREDENTIALS') {
        setPassword('')
        passwordRef.current?.focus()
      }
    },
  })

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submit.isPending) return
    const empty = missingFields(email, password)
    setMissing(empty)
    if (empty.length > 0) {
      submit.reset()
      ;(empty[0] === 'email' ? emailRef : passwordRef).current?.focus()
      return
    }
    submit.mutate({ email: email.trim(), password })
  }

  const error =
    missing.length > 0
      ? EMPTY_FIELDS_MESSAGE
      : submit.isError
        ? loginErrorMessage(submit.error)
        : null
  const invalid = (field: LoginField) => missing.includes(field)

  return (
    <div className="flex min-h-svh bg-background text-foreground">
      <PageMain>
        <section className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8 pb-[10vh]">
          <p className="flex justify-center">
            <BrandLogo className="h-12" />
          </p>

          {cameFromExpiredSession(location.state) && (
            <p role="status" className="rounded-lg bg-muted p-4 text-body text-foreground">
              로그인이 풀렸습니다. 다시 로그인해 주세요.
            </p>
          )}

          <div className="space-y-2">
            <h1 className="font-display text-h1 font-semibold">로그인</h1>
            <p className="text-body text-muted-foreground">
              등록된 컨설턴트 계정으로 로그인합니다.
            </p>
          </div>

          <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <label htmlFor="login-email" className="text-label font-medium">
                이메일
              </label>
              <Input
                ref={emailRef}
                id="login-email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={invalid('email') || undefined}
                aria-describedby={invalid('email') ? ERROR_ID : undefined}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="login-password" className="text-label font-medium">
                비밀번호
              </label>
              <Input
                ref={passwordRef}
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={invalid('password') || undefined}
                aria-describedby={invalid('password') ? ERROR_ID : undefined}
              />
            </div>

            <Button type="submit" aria-disabled={submit.isPending} className="mt-1 w-full">
              {submit.isPending ? '로그인하는 중…' : '로그인'}
            </Button>

            {error !== null && (
              <p id={ERROR_ID} role="alert" className="text-caption text-destructive">
                {error}
              </p>
            )}
          </form>

          {isApiMocked() && (
            <p className="text-caption text-muted-foreground">
              목 API 계정: consultant1@example.com / demo-password
            </p>
          )}
        </section>
      </PageMain>
    </div>
  )
}
