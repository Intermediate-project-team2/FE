/** 화면 주소. 라우트 정의는 app/router/router.tsx. 화면이 늘면 여기에 함께 더한다. */
export const routes = {
  home: '/',
  conversation: (conversationId: string) => `/conversations/${encodeURIComponent(conversationId)}`,
}
