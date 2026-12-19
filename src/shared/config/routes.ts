/** 화면 주소. 라우트 정의는 app/router/router.tsx. 화면이 늘면 여기에 함께 더한다. */
export const routes = {
  home: '/',
  /** 로그인 화면. `next`는 로그인한 뒤 돌아갈 앱 안 주소다(첫 화면이면 붙이지 않는다) (phase 11) */
  login: (next?: string) =>
    next === undefined || next === '/' ? '/login' : `/login?${new URLSearchParams({ next })}`,
  conversation: (conversationId: string) => `/conversations/${encodeURIComponent(conversationId)}`,
  /** 공고 화면. `page`는 처음 보일 PDF 쪽이다(`?page=N`, 없으면 첫 쪽) (phase 13) */
  document: (docId: string, page?: number | null) =>
    `/documents/${encodeURIComponent(docId)}${page == null ? '' : `?page=${page}`}`,
}
