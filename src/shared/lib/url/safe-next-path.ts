const HOME = '/'
const LOGIN = '/login'

/**
 * 로그인한 뒤 돌아갈 주소(`/login?next=`)를 앱 안 경로로만 받는다 (phase 11). 아니면 첫 화면이다.
 * `//evil.example`·`/\evil.example`은 브라우저가 다른 출처로 읽으므로 막는다(열린 리다이렉트).
 * 로그인 화면 자신으로 돌아가는 값도 첫 화면으로 바꾼다.
 */
export function safeNextPath(value: string | null | undefined): string {
  if (!value?.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return HOME
  const base = 'http://app.invalid'
  let url: URL
  try {
    url = new URL(value, base)
  } catch {
    return HOME
  }
  if (url.origin !== base) return HOME
  if (url.pathname === LOGIN) return HOME
  return value
}
