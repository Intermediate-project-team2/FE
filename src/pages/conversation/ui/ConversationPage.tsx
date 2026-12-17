import { useCallback, useRef, type ReactNode, type RefObject } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'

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
import { useDocumentTitle, useMediaQuery } from '@/shared/lib/dom'
import { shortTitle } from '@/shared/lib/text'
import { Button } from '@/shared/ui/button'
import { ErrorState } from '@/shared/ui/error-state'
import { PageMain } from '@/shared/ui/page-main'
import { Sheet, SheetContent } from '@/shared/ui/sheet'
import { Skeleton } from '@/shared/ui/skeleton'

import { composerHint } from '../lib/composer-hint'
import { openedBySourceLink, parseSource, SOURCE_PARAM, sourceSearch } from '../lib/source-param'
import { AnswerMarkdown } from './AnswerMarkdown'
import { CitationList } from './CitationList'
import { QuestionBubble } from './QuestionBubble'
import { SourcePanel } from './SourcePanel'

/** 채팅과 출처 원문 패널을 나란히 둘 수 있는 폭 (Tailwind `xl`). 좁으면 패널이 채팅을 덮는다 (phase 08) */
const SIDE_BY_SIDE = '(min-width: 80rem)'

/**
 * 대화 화면 (phase 04·06·07). 메시지를 오래된 순으로 보이고, 보내는 중이나 답변 중(is_answering)이면 진행 문구를,
 * 스트림 실패면 문구와 다시 묻기를, 답 없이 끝난 마지막 질문이면 재시도 버튼만 둔다 (계약 v2).
 * AI 답은 Markdown과 출처 번호·출처 목록으로 그리고, 마지막 clarification에는 선택지 버튼을 둔다 (phase 07).
 * 출처를 누르면(주소 `?source=`) 원문 패널이 넓은 화면에서는 채팅 옆, 좁은 화면에서는 채팅 위에 열린다 (phase 08).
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
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const sideBySide = useMediaQuery(SIDE_BY_SIDE)
  const mainRef = useRef<HTMLElement>(null)
  /**
   * 패널이 사라질 때 포커스를 채팅에서 그 출처를 여는 링크(본문 알약이 먼저)로 보낸다. 닫기 버튼이나 패널 안 번호에
   * 있던 포커스가 body로 빠지지 않게 한다. `search`는 닫히기 직전에 열려 있던 출처의 `?source=`다 (리뷰 08·09).
   */
  const focusSourceLink = useCallback((search: string | undefined) => {
    if (search === undefined) return
    mainRef.current?.querySelector<HTMLElement>(`a[href$="${search}"]`)?.focus()
  }, [])
  // 넓은 화면 패널: 뒤로 가기로 닫히면 closeSource를 거치지 않는다. 사라질 때 포커스가 패널 안이었으면 돌려보낸다.
  // 콜백이 바뀌지 않아야 근거를 바꿀 때(다시 그릴 때)는 돌지 않고 패널이 사라질 때만 돈다.
  const asideRef = useCallback(
    (node: HTMLElement | null) => {
      if (node === null) return
      return () => {
        if (node.contains(document.activeElement)) focusSourceLink(node.dataset.source)
      }
    },
    [focusSourceLink],
  )

  const firstQuestion =
    messages.data?.messages.find((m) => m.role === 'user')?.content ??
    (stream.state === 'idle' ? undefined : stream.question)
  useDocumentTitle(firstQuestion === undefined ? undefined : shortTitle(firstQuestion))

  // 다시 묻기: 같은 질문을 다시 보낸다. 계약 v2는 새로 저장하지 않고 그 질문으로 다시 실행한다.
  const resend = useMutation({
    mutationFn: (question: string) =>
      sendMessage(question, { conversationId, queryClient, navigate, retry: true }),
  })
  // clarification 선택지: 고른 값을 그대로 새 질문으로 보낸다 (계약 v2 6번 options). 다시 보내기가 아니다.
  // 오류 문구를 그 clarification에만 보이려고 메시지 id를 같이 넘긴다 (리뷰 07).
  const choose = useMutation({
    mutationFn: ({ option }: { messageId: string; option: string }) =>
      sendMessage(option, { conversationId, queryClient, navigate }),
  })

  if (messages.isPending) {
    return (
      <ConversationLayout>
        <div className="space-y-4">
          <p role="status" className="sr-only">
            대화를 불러오는 중
          </p>
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </ConversationLayout>
    )
  }

  // 받은 적이 없을 때만 에러 화면. 이미 받았는데 다시 받기(답변 중 폴링 등)가 실패하면 보던 대화를 그대로 두고
  // 다음 다시 받기를 기다린다 (리뷰 06).
  if (messages.data === undefined) {
    return (
      <ConversationLayout>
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
      </ConversationLayout>
    )
  }

  const list = messages.data.messages
  const last = list.at(-1)
  // BE에서 run이 아직 도는 중 (새로고침했거나 스트림이 끊김)
  const answering = stream.state !== 'streaming' && messages.data.isAnswering
  // 답 없이 끝난 마지막 질문: 문구 없이 재시도 버튼만 (FE 승인 코멘트, PR #9)
  const unanswered =
    stream.state === 'idle' && !answering && last?.role === 'user' ? last.content : null

  // 패널에 열린 출처. 주소의 출처가 이 대화에 없으면 열지 않는다
  const sourceRef = parseSource(searchParams.get(SOURCE_PARAM))
  const sourceMessage =
    sourceRef === null
      ? undefined
      : list.find((message) => message.messageId === sourceRef.messageId)
  const source = sourceMessage?.citations.find((citation) => citation.number === sourceRef?.number)
  const openSearch =
    source === undefined || sourceMessage === undefined
      ? undefined
      : sourceSearch(sourceMessage.messageId, source.number)
  // 출처 링크로 열었으면 그 기록으로 돌아가고(뒤로 가기와 같음), 주소로 바로 들어왔으면 출처만 뺀다.
  // 대화상자(Sheet)는 열린 동안 포커스를 가두므로, 닫힌 뒤(onCloseAutoFocus)에 한 번 더 보낸다.
  const closeSource = () => {
    focusSourceLink(openSearch)
    if (openedBySourceLink(location.state)) void navigate(-1)
    else void navigate({ pathname: location.pathname }, { replace: true })
  }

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
  // 실패 문구는 실패한 그 질문의 다시 묻기 옆에만 둔다. 다른 질문이 실패해도 남지 않게 한다 (리뷰 07).
  const resendError = (question: string) =>
    resend.isError &&
    resend.variables === question && (
      <p className="text-caption text-destructive">
        질문을 보내지 못했습니다. {describeError(resend.error).description}
      </p>
    )

  const panel =
    source === undefined || sourceMessage === undefined ? null : sideBySide ? (
      <aside
        ref={asideRef}
        data-source={openSearch}
        aria-label="출처 원문"
        className="sticky top-0 h-svh w-1/2 shrink-0 border-l border-border bg-background"
        // 대화상자처럼 Esc로 닫는다. 비모달이라 포커스가 패널 안에 있을 때만이다 (리뷰 08)
        onKeyDown={(event) => {
          if (event.key === 'Escape') closeSource()
        }}
      >
        <SourcePanel
          citation={source}
          messageId={sourceMessage.messageId}
          citations={sourceMessage.citations}
          onClose={closeSource}
        />
      </aside>
    ) : (
      <Sheet
        open
        onOpenChange={(open) => {
          if (!open) closeSource()
        }}
      >
        <SheetContent
          side="right"
          showCloseButton={false}
          aria-describedby={undefined}
          className="w-full max-w-none gap-0 p-0 sm:max-w-2xl"
          // 어떻게 닫혔든(✕·Esc·뒤로 가기) 마지막에 열려 있던 출처의 채팅 링크로 포커스를 보낸다
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            focusSourceLink(openSearch)
          }}
        >
          <SourcePanel
            citation={source}
            messageId={sourceMessage.messageId}
            citations={sourceMessage.citations}
            onClose={closeSource}
            dialog
          />
        </SheetContent>
      </Sheet>
    )

  return (
    <ConversationLayout panel={panel} mainRef={mainRef}>
      <div className="flex-1 space-y-6 pb-10">
        {/* 화면 이동 때 포커스가 갈 h1. 질문은 말풍선이라 제목 태그가 아니어서 대화 제목을 따로 둔다 */}
        <h1 className="sr-only">
          {firstQuestion === undefined ? '대화' : shortTitle(firstQuestion)}
        </h1>

        {list.length === 0 && stream.state === 'idle' && (
          <p className="text-body text-muted-foreground">아직 질문이 없습니다.</p>
        )}

        {list.map((message) => (
          <MessageBlock key={message.messageId} message={message}>
            {/* 지난 clarification의 선택지는 누를 수 없으니 마지막일 때만 둔다. 고른 답은 다음 질문 말풍선으로 남는다 */}
            {message === last && stream.state !== 'streaming' && !answering && (
              <Options
                options={message.options}
                pending={choose.isPending}
                error={
                  choose.isError && choose.variables.messageId === message.messageId
                    ? choose.error
                    : null
                }
                onChoose={(option) => choose.mutate({ messageId: message.messageId, option })}
              />
            )}
          </MessageBlock>
        ))}

        <StreamStatus stream={stream} answering={answering} />

        {unanswered !== null && (
          <div className="flex flex-col items-end gap-1">
            {resendButton(unanswered)}
            {resendError(unanswered)}
          </div>
        )}

        {stream.state === 'failed' && (
          <div role="alert" className="space-y-3 rounded-lg bg-muted p-4">
            <p className="text-body text-foreground">{stream.message}</p>
            {resendButton(stream.question)}
            {resendError(stream.question)}
          </div>
        )}
      </div>

      <div className="sticky bottom-0 -mx-4 bg-background px-4 pt-2 pb-4 shadow-float md:-mx-10 md:px-10">
        <AskQuestionForm
          conversationId={conversationId}
          disabled={stream.state === 'streaming' || answering}
          placeholder={composerHint(last)}
        />
      </div>
    </ConversationLayout>
  )
}

/**
 * 대화 화면 틀: 본문(main) 옆에 출처 원문 패널 자리 (phase 08). 불러오는 중·실패·대화 모두 이 틀이라
 * 상태가 바뀌어도 main이 같은 요소로 남는다. 좁은 화면의 패널(Sheet)은 포털이라 자리를 차지하지 않는다.
 */
function ConversationLayout({
  children,
  panel,
  mainRef,
}: {
  children: ReactNode
  panel?: ReactNode
  mainRef?: RefObject<HTMLElement | null>
}) {
  return (
    <div className="flex min-w-0 flex-1">
      <PageMain ref={mainRef}>{children}</PageMain>
      {panel}
    </div>
  )
}

/**
 * 내 질문은 오른쪽 말풍선, AI 답은 말풍선 없이 본문 폭 전체 (design-system 4.8).
 * 답은 Markdown 본문, 출처 목록, (마지막 clarification이면) 선택지 순이다. abstain은 흐린 글자다.
 */
function MessageBlock({ message, children }: { message: Message; children?: ReactNode }) {
  if (message.role === 'user') {
    return <QuestionBubble id={`question-${message.messageId}`} text={message.content} />
  }
  return (
    <div className="space-y-4">
      <AnswerMarkdown
        messageId={message.messageId}
        content={message.content}
        citations={message.citations}
        muted={message.type === 'abstain'}
      />
      <CitationList messageId={message.messageId} citations={message.citations} />
      {message.type === 'clarification' && children}
    </div>
  )
}

type OptionsProps = {
  options: string[]
  pending: boolean
  error: Error | null
  onChoose: (option: string) => void
}

/** clarification 선택지 (`outline` `sm`). 누르면 그 값을 질문으로 보낸다 */
function Options({ options, pending, error, onChoose }: OptionsProps) {
  if (options.length === 0) return null
  return (
    <div className="space-y-2">
      <ul aria-label="선택지" className="flex flex-wrap gap-2">
        {options.map((option) => (
          <li key={option}>
            <Button
              variant="outline"
              size="sm"
              aria-disabled={pending}
              onClick={() => {
                if (!pending) onChoose(option)
              }}
            >
              {option}
            </Button>
          </li>
        ))}
      </ul>
      {error !== null && (
        <p role="alert" className="text-caption text-destructive">
          답을 보내지 못했습니다. {describeError(error).description}
        </p>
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
