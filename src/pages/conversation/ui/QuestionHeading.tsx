import { useState } from 'react'

import { Button } from '@/shared/ui/button'

/** 이 길이를 넘거나 줄바꿈이 있으면 3줄로 자르고 펼치기 버튼을 둔다 */
const LONG_QUESTION = 120

type QuestionHeadingProps = {
  text: string
  /** 첫 질문은 페이지 h1, 다음부터 h2 */
  level: 1 | 2
  id: string
}

/**
 * 대화 화면의 질문 제목. 긴 질문(공고 문단을 붙여 넣은 질문 등)은 3줄까지 보이고 펼칠 수 있다
 * (phase 05 리뷰 발견 사항 1 → phase 04). 공백 없는 긴 글자(URL)는 body의 wrap-break-word로 줄을 바꾼다.
 */
export function QuestionHeading({ text, level, id }: QuestionHeadingProps) {
  const [expanded, setExpanded] = useState(false)
  const long = text.length > LONG_QUESTION || text.includes('\n')
  const Heading = level === 1 ? 'h1' : 'h2'

  return (
    <div className="space-y-2">
      <Heading
        id={id}
        className={`font-display text-h1 font-semibold whitespace-pre-line ${long && !expanded ? 'line-clamp-3' : ''}`}
      >
        {text}
      </Heading>
      {long && (
        <Button
          variant="link"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded((value) => !value)}
          className="text-label text-muted-foreground"
        >
          {expanded ? '질문 접기' : '질문 전체 보기'}
        </Button>
      )}
    </div>
  )
}
