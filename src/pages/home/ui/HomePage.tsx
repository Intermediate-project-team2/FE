import { useDocumentTitle } from '@/shared/lib/dom'
import { Button } from '@/shared/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { Input } from '@/shared/ui/input'

/**
 * 첫 화면. 지금은 디자인 시스템 견본(phase 02)이다. 라이트·다크에서 토큰과 기본 컴포넌트를 눈으로 확인한다.
 * 실제 첫 화면을 만드는 phase에서 지운다.
 */
export function HomePage() {
  useDocumentTitle(undefined)
  return (
    <div className="space-y-20">
      <section className="max-w-165 space-y-4">
        <p className="text-label font-medium text-muted-foreground">디자인 시스템 견본</p>
        <h1 className="font-display text-h1 font-semibold md:text-display md:font-medium">
          공고 문서를 넣고, 근거와 함께 답을 받습니다
        </h1>
        <p className="text-body-lg text-muted-foreground">
          검정은 사람이 하는 동작, 틸은 AI가 만든 결과에 씁니다. 화면을 만들 때는
          docs/design-system.md와 shared/ui를 따릅니다.
        </p>
      </section>

      <section aria-labelledby="sample-buttons" className="space-y-6">
        <h2 id="sample-buttons" className="text-h2 font-medium">
          버튼
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button>제안서 초안 만들기</Button>
          <Button variant="secondary" size="sm">
            필터
          </Button>
          <Button variant="outline" size="lg">
            원문 보기
          </Button>
          <Button variant="ghost">취소</Button>
          <Button variant="link">자세히 보기</Button>
          <Button variant="destructive">문서 삭제</Button>
          <Button disabled>업로드 중</Button>
        </div>
      </section>

      <section aria-labelledby="sample-inputs" className="space-y-6">
        <h2 id="sample-inputs" className="text-h2 font-medium">
          입력창
        </h2>
        <div className="grid gap-6 md:grid-cols-3">
          <div className="space-y-2">
            <label htmlFor="sample-question" className="text-label font-medium">
              질문
            </label>
            <Input id="sample-question" placeholder="이 공고의 기술 평가 배점은?" />
          </div>
          <div className="space-y-2">
            <label htmlFor="sample-budget" className="text-label font-medium">
              사업 예산
            </label>
            <Input
              id="sample-budget"
              defaultValue="오억"
              aria-invalid="true"
              aria-describedby="sample-budget-error"
            />
            <p id="sample-budget-error" className="text-caption text-destructive">
              숫자로 입력해 주세요.
            </p>
          </div>
          <div className="space-y-2">
            <label htmlFor="sample-org" className="text-label font-medium">
              발주 기관
            </label>
            <Input id="sample-org" defaultValue="조달청" disabled />
          </div>
        </div>
      </section>

      <section aria-labelledby="sample-cards" className="space-y-6">
        <h2 id="sample-cards" className="text-h2 font-medium">
          카드와 포인트 색
        </h2>
        <div className="grid gap-6 md:grid-cols-3">
          <Card className="border">
            <CardHeader>
              <CardTitle>
                <h3>평가 기준 요약</h3>
              </CardTitle>
              <CardDescription>
                기술 평가는 90점이고, 수행 계획이 35점으로 가장 큽니다{' '}
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-soft px-1.5 text-caption font-semibold text-brand">
                  1
                </span>
              </CardDescription>
            </CardHeader>
            <a href="#sample-cards" className="text-body text-brand">
              제안요청서 p.14 「평가 기준」
            </a>
          </Card>
          <Card className="bg-muted">
            <CardHeader>
              <CardTitle>
                <h3>에이전트 진행</h3>
              </CardTitle>
              <CardDescription>보조 면(bg-muted) 위의 카드</CardDescription>
            </CardHeader>
            <p role="status" className="flex items-center gap-2 text-label text-muted-foreground">
              <span aria-hidden="true" className="size-2 rounded-full bg-brand" />
              <span className="font-medium text-brand">RFP 3건을 읽는 중</span> · 2/3단계
            </p>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>
                <h3>경계 없는 카드</h3>
              </CardTitle>
              <CardDescription>
                바탕과 같은 면이라 이미지나 내용이 모양을 만듭니다. 그림자는 쓰지 않습니다.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </section>
    </div>
  )
}
