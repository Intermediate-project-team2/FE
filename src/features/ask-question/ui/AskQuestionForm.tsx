import { useId, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowUp } from 'lucide-react'
import { useNavigate } from 'react-router'

import { createConversation, conversationKeys } from '@/entities/conversation'
import { describeError } from '@/shared/api'
import { routes } from '@/shared/config'
import { Button } from '@/shared/ui/button'

import { isSubmitKey } from '../lib/submit-key'
import { normalizeQuestion } from '../model/normalize-question'

type AskQuestionFormProps = {
  /** 질문창 아래에 둘 예시 질문. 누르면 그 질문으로 바로 묻는다 */
  examples?: string[]
  placeholder?: string
}

/**
 * 질문창 (design-system 4.8). 보내면 새 대화를 만들고 그 대화 화면으로 이동한다.
 * Enter는 보내기, Shift+Enter는 줄바꿈. 한글 조합을 끝내는 Enter로는 보내지 않는다.
 */
export function AskQuestionForm({
  examples = [],
  placeholder = 'RFP 문서에 대해 질문하세요',
}: AskQuestionFormProps) {
  const id = useId()
  const [value, setValue] = useState('')
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const ask = useMutation({
    mutationFn: createConversation,
    onSuccess: async (thread) => {
      setValue('')
      // 기록은 뒤에서 다시 받는다. 기다리면 그만큼 대화 화면으로 늦게 넘어간다 (리뷰 03).
      void queryClient.invalidateQueries({ queryKey: conversationKeys.list() })
      await navigate(routes.thread(thread.id))
    },
  })

  const question = normalizeQuestion(value)
  const canSend = question !== null && !ask.isPending

  function send(text: string | null) {
    if (text === null || ask.isPending) return
    ask.mutate(text)
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    send(question)
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    const { key, shiftKey, keyCode } = event
    if (!isSubmitKey({ key, shiftKey, keyCode, isComposing: event.nativeEvent.isComposing })) return
    event.preventDefault()
    send(question)
  }

  const errorId = `${id}-error`

  return (
    <div className="space-y-4">
      <form onSubmit={onSubmit} className="relative">
        <label htmlFor={id} className="sr-only">
          질문
        </label>
        <textarea
          id={id}
          name="question"
          rows={1}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          aria-busy={ask.isPending}
          aria-invalid={ask.isError || undefined}
          aria-describedby={ask.isError ? errorId : undefined}
          className="block field-sizing-content max-h-48 min-h-14 w-full resize-none rounded-[1.75rem] border border-control-border bg-background py-4 ps-5 pe-15 text-body text-foreground transition-colors placeholder:text-placeholder aria-invalid:border-destructive"
        />
        <Button
          type="submit"
          size="icon"
          aria-label="질문 보내기"
          aria-disabled={!canSend}
          onClick={(event) => {
            if (!canSend) event.preventDefault()
          }}
          className="absolute end-2 bottom-2 aria-disabled:bg-muted aria-disabled:text-muted-foreground"
        >
          <ArrowUp />
        </Button>
      </form>

      {ask.isError && (
        <p id={errorId} role="alert" className="ps-5 text-caption text-destructive">
          질문을 보내지 못했습니다. {describeError(ask.error).description}
        </p>
      )}

      {examples.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="예시 질문">
          {examples.map((example) => (
            <li key={example}>
              <Button
                type="button"
                variant="secondary"
                aria-disabled={ask.isPending}
                onClick={() => send(normalizeQuestion(example))}
                className="h-9 px-4"
              >
                {example}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
