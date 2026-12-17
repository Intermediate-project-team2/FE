import { AskQuestionForm } from '@/features/ask-question'
import { useDocumentTitle } from '@/shared/lib/dom'
import { PageMain } from '@/shared/ui/page-main'

/** 예시 질문. 누르면 그 질문으로 새 대화를 시작한다. */
const EXAMPLES = [
  '이 공고의 기술 평가 배점이 어떻게 돼?',
  '사업 예산과 계약 기간을 알려 줘',
  '제안서 제출 서류를 정리해 줘',
]

/** 첫 화면: 큰 제목과 질문창 (phase 03). 질문하면 새 대화 화면으로 이동한다. */
export function HomePage() {
  useDocumentTitle(undefined)
  return (
    <PageMain>
      <section className="flex flex-1 flex-col justify-center gap-8 pb-[10vh]">
        <h1 className="text-center font-display text-h1 font-semibold md:text-display md:font-medium">
          RFP 문서에 무엇이든 물어보세요
        </h1>
        <AskQuestionForm examples={EXAMPLES} />
      </section>
    </PageMain>
  )
}
