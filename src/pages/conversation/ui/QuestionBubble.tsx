import { useState } from 'react'

import { Button } from '@/shared/ui/button'

/** 이 길이를 넘거나 줄바꿈이 많으면 6줄로 자르고 펼치기 버튼을 둔다 */
const LONG_QUESTION = 240

type QuestionBubbleProps = {
  text: string
  id: string
}

/**
 * 내 질문 말풍선 (design-system 4.8). 오른쪽에 붙고, AI 답과 달리 회색 면이다.
 * 긴 질문(공고 문단을 붙여 넣은 질문 등)은 6줄까지 보이고, 말풍선 안 아래 오른쪽의 버튼으로 펼친다
 * (phase 05 리뷰 발견 사항 1 → phase 04).
 * 제목 태그가 아니다. 페이지 h1은 대화 화면이 따로 둔다.
 */
export function QuestionBubble({ text, id }: QuestionBubbleProps) {
  const [expanded, setExpanded] = useState(false)
  const long = text.length > LONG_QUESTION || text.split('\n').length > 6

  return (
    <div className="flex justify-end">
      <div
        data-message-role="user"
        className="max-w-[85%] rounded-[1.25rem] bg-secondary px-5 py-3 text-secondary-foreground"
      >
        <p
          id={id}
          className={`text-body whitespace-pre-wrap ${long && !expanded ? 'line-clamp-6' : ''}`}
        >
          <span className="sr-only">내 질문: </span>
          {text}
        </p>
        {long && (
          <div className="mt-2 flex justify-end">
            <Button
              variant="link"
              aria-expanded={expanded}
              aria-controls={id}
              onClick={() => setExpanded((value) => !value)}
              className="text-label text-muted-foreground"
            >
              {expanded ? '질문 접기' : '질문 전체 보기'}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
