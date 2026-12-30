import { useEffect } from 'react'

/** 서비스 이름 (phase 24). `index.html`의 `<title>`과 같게 둔다 */
const APP_NAME = 'JADU'

/**
 * 문서 제목을 `제목 · JADU`로 정한다. 제목이 없으면(데이터를 받기 전) `JADU`.
 * 화면을 떠날 때 되돌리지 않는다. 모든 화면이 제목을 정하므로 다음 화면이 덮는다.
 */
export function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : APP_NAME
  }, [title])
}
