// 개발용 목 API (MSW). BE 없이 화면을 만들 때 쓴다. 켜는 법: docs/architecture.md 3장 "목 API".
// BE API 명세가 나오면 그 형식을 그대로 흉내 내서 엔드포인트마다 핸들러를 더한다.
import { http, HttpResponse } from 'msw'

const API = '/api'

export const handlers = [
  // 예시: 목이 켜졌는지 확인하는 엔드포인트. 실제 핸들러를 더하면 지운다.
  http.get(`${API}/health`, () => HttpResponse.json({ status: 'ok' })),
]
