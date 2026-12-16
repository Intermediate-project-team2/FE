import { useDocumentTitle } from '@/shared/lib/dom'

/** 첫 화면. 디자인이 정해지면 실제 화면으로 바꾼다. */
export function HomePage() {
  useDocumentTitle(undefined)
  return (
    <section className="space-y-4">
      <h1 className="font-display text-3xl leading-tight md:text-4xl">team2</h1>
      <p className="text-muted-foreground">
        프로젝트 골격만 있는 상태입니다. 디자인 시스템은 docs/design-system.md에서 정합니다.
      </p>
    </section>
  )
}
