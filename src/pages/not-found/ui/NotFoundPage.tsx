import { Link } from 'react-router'

import { useDocumentTitle } from '@/shared/lib/dom'
import { Button } from '@/shared/ui/button'
import { PageMain } from '@/shared/ui/page-main'

export function NotFoundPage() {
  useDocumentTitle('페이지를 찾을 수 없습니다')
  return (
    <PageMain>
      <section className="space-y-4 text-center">
        <h1 className="font-display text-h1 font-semibold">페이지를 찾을 수 없습니다</h1>
        <Button asChild variant="outline">
          <Link to="/">첫 화면으로</Link>
        </Button>
      </section>
    </PageMain>
  )
}
