/**
 * BE API 호출용 fetch 래퍼.
 * axios 대신 브라우저 기본 fetch를 써서 외부 의존성을 줄인다 (docs/architecture.md 참고).
 */

// .env에 빈 값(VITE_API_BASE_URL=)으로 두면 빈 문자열이 들어오므로 ?? 가 아니라 || 로 기본값을 쓴다.
// 쿠키 인증을 쓰면 같은 출처의 상대 경로여야 쿠키가 붙는다 (개발 중엔 Vite proxy, docs/architecture.md 3장).
const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

/**
 * BE 에러 응답 본문. BE와 합의한 형식으로 맞춘다 (docs/architecture.md 3장 "BE와 합의할 것").
 * `message`는 화면에 그대로 보여 줘도 되는 문장이어야 한다.
 */
type ApiErrorBody = { code: string; message: string; detail?: unknown }

function isApiErrorBody(body: unknown): body is ApiErrorBody {
  if (typeof body !== 'object' || body === null) return false
  const { code, message } = body as Record<string, unknown>
  return typeof code === 'string' && typeof message === 'string'
}

export class ApiError extends Error {
  readonly status: number
  readonly body: unknown
  /** BE 에러 코드 (`NOT_FOUND`, `NOT_AUTHENTICATED` 등). 본문이 BE 형식이 아니면 undefined */
  readonly code: string | undefined

  constructor(status: number, body: unknown, message?: string) {
    const known = isApiErrorBody(body) ? body : undefined
    super(message ?? known?.message ?? `API 요청 실패 (${status})`)
    this.name = 'ApiError'
    this.status = status
    this.body = body
    this.code = known?.code
  }
}

type Query = Record<string, string | number | boolean | undefined>

type RequestOptions = Omit<RequestInit, 'body' | 'method'> & {
  body?: unknown
  query?: Query
}

/** BE 주소. 같은 출처의 기본 경로 아래이고, 쿼리에서 undefined는 뺀다. SSE 요청(event-stream.ts)도 쓴다. */
export function apiUrl(path: string, query?: Query) {
  const url = new URL(BASE_URL + path, window.location.origin)
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, String(value))
    }
  }
  return url
}

/**
 * 응답 본문. JSON이면 파싱하고 아니면 글자 그대로. 본문이 비면(204 등) undefined다.
 * 204에도 `Content-Type: application/json`을 붙이는 서버가 있어서 머리글만 보고 파싱하지 않는다 (phase 11, 계약 3번).
 */
export async function readBody(response: Response): Promise<unknown> {
  const text = await response.text()
  if (text === '') return undefined
  const isJson = response.headers.get('Content-Type')?.includes('application/json')
  return isJson ? (JSON.parse(text) as unknown) : text
}

async function request<T>(method: string, path: string, options: RequestOptions = {}) {
  const { body, query, headers, ...init } = options
  // FormData는 그대로 보낸다. Content-Type은 브라우저가 boundary와 함께 붙인다.
  const isFormData = body instanceof FormData

  const response = await fetch(apiUrl(path, query), {
    ...init,
    method,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(body !== undefined && !isFormData ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
  })

  const data = await readBody(response)

  if (!response.ok) throw new ApiError(response.status, data)
  return data as T
}

/**
 * 본문을 Blob으로 받는다 (계약 7번 공고 PDF). 실패하면 `request`처럼 BE 본문을 담은 `ApiError`다.
 * BE `raw` 응답에는 `Cache-Control`이 없어 브라우저가 경험적으로 캐시하고, 파일이 바뀌어도(예전 BE의 견본 PDF)
 * 다시 묻지 않았다. 그래서 늘 BE에 바뀌었는지 묻는다. 같으면 304라 다시 받지 않는다 (phase 22).
 */
async function getBlob(path: string, options: Omit<RequestOptions, 'body'> = {}) {
  const { query, ...init } = options
  const response = await fetch(apiUrl(path, query), {
    ...init,
    method: 'GET',
    credentials: 'include',
    cache: 'no-cache',
  })
  if (!response.ok) throw new ApiError(response.status, await readBody(response))
  return response.blob()
}

export const apiClient = {
  get: <T>(path: string, options?: RequestOptions) => request<T>('GET', path, options),
  getBlob,
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>('POST', path, { ...options, body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>('PUT', path, { ...options, body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>('PATCH', path, { ...options, body }),
  delete: <T>(path: string, options?: RequestOptions) => request<T>('DELETE', path, options),
}
