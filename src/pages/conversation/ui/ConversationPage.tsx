import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router'

import { AskQuestionForm, sendMessage } from '@/features/ask-question'
import {
  messagesQuery,
  messagesRefetchInterval,
  streamQuery,
  type ConversationStream,
  type Message,
} from '@/entities/conversation'
import { describeError } from '@/shared/api'
import { routes } from '@/shared/config'
import { useDocumentTitle } from '@/shared/lib/dom'
import { shortTitle } from '@/shared/lib/text'
import { Button } from '@/shared/ui/button'
import { ErrorState } from '@/shared/ui/error-state'
import { Skeleton } from '@/shared/ui/skeleton'

import { QuestionBubble } from './QuestionBubble'

/**
 * 대화 화면 (phase 04·06). 메시지를 오래된 순으로 보이고, 보내는 중이나 답변 중(is_answering)이면 진행 문구를,
 * 스트림 실패면 문구와 다시 묻기를, 답 없이 끝난 마지막 질문이면 재시도 버튼만 둔다 (계약 v2).
 * 답변은 글자 그대로 보인다. Markdown·출처·선택지 버튼은 phase 07.
 */
export function ConversationPage() {
  const { conversationId = '' } = useParams()
  // 같은 경로의 다른 대화로 옮기면 React Router는 이 컴포넌트를 다시 쓴다. 대화마다 새로 그려서
  // 질문창·다시 묻기의 보내는 상태와 입력이 다른 대화로 넘어가지 않게 한다 (리뷰 04).
  return <ConversationView key={conversationId} conversationId={conversationId} />
}

function ConversationView({ conversationId }: { conversationId: string }) {
  const { data: stream } = useQuery(streamQuery(conversationId))
  const messages = useQuery({
    ...messagesQuery(conversationId),
    // 답변 중(is_answering)이면 다시 받는다. 이 화면에서 보내는 중이면 스트림이 알려 주므로 받지 않는다.
    refetchInterval: (query) =>
      stream.state === 'streaming' ? false : messagesRefetchInterval(query.state.data),
  })
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const firstQuestion =
    messages.data?.messages.find((m) => m.role === 'user')?.content ??
    (stream.state === 'idle' ? undefined : stream.question)
  useDocumentTitle(firstQuestion === undefined ? undefined : shortTitle(firstQuestion))

  // 다시 묻기: 같은 질문을 다시 보낸다. 계약 v2는 새로 저장하지 않고 그 질문으로 다시 실행한다.
  const resend = useMutation({
    mutationFn: (question: string) =>
      sendMessage(question, { conversationId, queryClient, navigate, retry: true }),
  })

  if (messages.isPending) {
    return (
      <div className="space-y-4">
        <p role="status" className="sr-only">
          대화를 불러오는 중
        </p>
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    )
  }

  // 받은 적이 없을 때만 에러 화면. 이미 받았는데 다시 받기(답변 중 폴링 등)가 실패하면 보던 대화를 그대로 두고
  // 다음 다시 받기를 기다린다 (리뷰 06).
  if (messages.data === undefined) {
    return (
      <ErrorState
        error={messages.error}
        titles={{ notFound: '대화를 찾을 수 없습니다', failed: '대화를 불러오지 못했습니다' }}
        onRetry={() => void messages.refetch()}
        action={
          <Button asChild variant="link">
            <Link to={routes.home}>새 질문</Link>
          </Button>
        }
      />
    )
  }

  const list = messages.data.messages
  const last = list.at(-1)
  // BE에서 run이 아직 도는 중 (새로고침했거나 스트림이 끊김)
  const answering = stream.state !== 'streaming' && messages.data.isAnswering
  // 답 없이 끝난 마지막 질문: 문구 없이 재시도 버튼만 (FE 승인 코멘트, PR #9)
  const unanswered =
    stream.state === 'idle' && !answering && last?.role === 'user' ? last.content : null

  const resendButton = (question: string) => (
    <Button
      variant="outline"
      size="sm"
      aria-disabled={resend.isPending}
      onClick={() => {
        if (!resend.isPending) resend.mutate(question)
      }}
    >
      다시 묻기
    </Button>
  )
  const resendError = resend.isError && (
    <p className="text-caption text-destructive">
      질문을 보내지 못했습니다. {describeError(resend.error).description}
    </p>
  )

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex-1 space-y-6 pb-10">
        {/* 화면 이동 때 포커스가 갈 h1. 질문은 말풍선이라 제목 태그가 아니어서 대화 제목을 따로 둔다 */}
        <h1 className="sr-only">
          {firstQuestion === undefined ? '대화' : shortTitle(firstQuestion)}
        </h1>

        {list.length === 0 && stream.state === 'idle' && (
          <p className="text-body text-muted-foreground">아직 질문이 없습니다.</p>
        )}

        {list.map((message) => (
          <MessageBlock key={message.messageId} message={message} />
        ))}

        <StreamStatus stream={stream} answering={answering} />

        {unanswered !== null && (
          <div className="flex flex-col items-end gap-1">
            {resendButton(unanswered)}
            {resendError}
          </div>
        )}

        {stream.state === 'failed' && (
          <div role="alert" className="space-y-3 rounded-lg bg-muted p-4">
            <p className="text-body text-foreground">{stream.message}</p>
            {resendButton(stream.question)}
            {resendError}
          </div>
        )}
      </div>

      <div className="sticky bottom-0 -mx-4 bg-background px-4 pt-2 pb-4 shadow-float md:-mx-10 md:px-10">
        <AskQuestionForm
          conversationId={conversationId}
          disabled={stream.state === 'streaming' || answering}
          placeholder="이어서 질문하세요"
        />
      </div>
    </div>
  )
}

/** 내 질문은 오른쪽 말풍선, AI 답은 말풍선 없이 본문 폭 전체 (design-system 4.8) */
function MessageBlock({ message }: { message: Message }) {
  if (message.role === 'user') {
    return <QuestionBubble id={`question-${message.messageId}`} text={message.content} />
  }
  return (
    <div className="space-y-3">
      {/* phase 04는 글자 그대로. Markdown 렌더링은 phase 06 */}
      <p className="text-body-lg whitespace-pre-wrap">{message.content}</p>
      {message.options.length > 0 && (
        <ul className="list-disc space-y-1 ps-6 text-body text-muted-foreground">
          {message.options.map((option) => (
            <li key={option}>{option}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** 보내는 중이나 답변 중의 진행 문구. 틸은 AI가 일하는 표시 (design-system 1.2) */
function StreamStatus({ stream, answering }: { stream: ConversationStream; answering: boolean }) {
  const text =
    stream.state === 'streaming'
      ? (stream.status ?? '질문을 보내는 중입니다')
      : answering
        ? '답변을 만드는 중입니다'
        : null
  if (text === null) return null
  return (
    <p role="status" className="flex items-center gap-2 text-body text-brand">
      <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-brand" />
      {text}
    </p>
  )
}
