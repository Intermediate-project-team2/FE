import { useQuery } from '@tanstack/react-query'

import { useObjectUrl } from '@/shared/lib/dom'
import { ErrorState } from '@/shared/ui/error-state'
import { Skeleton } from '@/shared/ui/skeleton'

import { documentRawQuery } from '../api/document-queries'
import { panelPdfUrl } from '../lib/document-url'

type DocumentPdfProps = {
  docId: string
  /** 사업명. iframe 이름이 "{사업명} 원문"이다 */
  title: string
  /** 보일 쪽. null이면 첫 쪽 */
  page: number | null
}

/**
 * 공고 원문 PDF 보기 (phase 08, 13). PDF를 Blob으로 받아 `blob:` 주소를 iframe에 넣고 `#page=N`으로 쪽을 옮긴다
 * (브라우저 내장 뷰어, `panelPdfUrl`). 받는 중이면 뼈대, 오류면 `ErrorState`다. 크기는 감싸는 쪽이 정한다.
 * 출처 원문 패널과 공고 화면이 같이 쓰고, 같은 쿼리 캐시라 화면을 오가도 다시 받지 않는다.
 */
export function DocumentPdf({ docId, title, page }: DocumentPdfProps) {
  const pdf = useQuery(documentRawQuery(docId))
  const url = useObjectUrl(pdf.data)
  const src = url === undefined ? undefined : panelPdfUrl(url, page)

  if (src !== undefined) {
    // 쪽만 바뀌어도 새로 연다. 같은 문서에서 #page만 바꾸면 뷰어가 쪽을 옮기지 않을 수 있다
    return <iframe key={src} src={src} title={`${title} 원문`} className="size-full" />
  }
  if (pdf.isError) {
    return (
      <div className="p-4">
        <ErrorState
          error={pdf.error}
          titles={{ notFound: '원문을 찾을 수 없습니다', failed: '원문을 불러오지 못했습니다' }}
          onRetry={() => void pdf.refetch()}
        />
      </div>
    )
  }
  return (
    <div className="space-y-3 p-4">
      <p role="status" className="sr-only">
        원문을 불러오는 중입니다
      </p>
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-2/3" />
    </div>
  )
}
