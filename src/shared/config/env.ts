/** 목 API(MSW)로 도는지 (`VITE_API_MOCK=true`). 로그인 화면이 목 계정을 알려 줄 때 쓴다 (phase 11) */
export const isApiMocked = () => import.meta.env.VITE_API_MOCK === 'true'
