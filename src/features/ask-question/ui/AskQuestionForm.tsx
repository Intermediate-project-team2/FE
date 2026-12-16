import { useId, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowUp } from 'lucide-react'
import { useNavigate } from 'react-router'

import { describeError } from '@/shared/api'
import { Button } from '@/shared/ui/button'

import { isSubmitKey } from '../lib/submit-key'
import { normalizeQuestion } from '../model/normalize-question'
import { sendMessage } from '../model/send-message'

type AskQuestionFormProps = {
  /** 후속 질문이면 그 대화. 없으면 새 대화를 만들고 스트림이 열리면 그 대화 화면으로 이동한다 */
  conversationId?: string
  /** 앞 질문에 답하는 중이라 보낼 수 없을 때 (대화 화면이 진행 상태로 정한다) */
  disabled?: boolean
  /** 질문창 아래에 둘 예시 질문. 누르면 그 질문으로 바로 묻는다 */
  examples?: string[]
  placeholder?: string
}

/**
 * 질문창 (design-system 4.8). 첫 화면과 대화 화면(후속 질문)이 같이 쓴다.
 * Enter는 보내기, Shift+Enter는 줄바꿈. 한글 조합을 끝내는 Enter로는 보내지 않는다.
 * 보내면 입력을 비우고, 스트림 전에 거절되면(409·422 등) 이유를 보이고 질문을 되살린다.
 */
export function AskQuestionForm({
  conversationId,
  disabled = false,
  examples = [],
  placeholder = 'RFP 문서에 대해 질문하세요',
}: AskQuestionFormProps) {
  const id = useId()
  const [value, setValue] = useState('')
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const ask = useMutation({
    mutationFn: (text: string) => sendMessage(text, { conversationId, queryClient, navigate }),
    onMutate: () => setValue(''),
    onError: (_error, text) => setValue(text),
  })

  const busy = ask.isPending || disabled
  const question = normalizeQuestion(value)
  const canSend = question !== null && !busy

  function send(text: string | null) {
    if (text === null || busy) return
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
          aria-busy={busy}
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
                aria-disabled={busy}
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
