// 계약 응답(snake_case)을 화면용 타입(camelCase)으로 바꾸는 곳. 키 형식이 바뀌면 여기만 고친다.
import type {
  Citation,
  CitationDto,
  ConversationSummary,
  ConversationSummaryDto,
  Message,
  MessageDto,
  MessagePage,
  MessagePageDto,
} from './types'

export const toConversationSummary = (dto: ConversationSummaryDto): ConversationSummary => ({
  conversationId: dto.conversation_id,
  title: dto.title,
  updatedAt: dto.updated_at,
})

/** `doc_id`가 null이면 고객사 프로필 출처다 (BE #48). PDF를 열 수 없어서 공고 출처와 타입을 나눈다 */
const toCitation = (dto: CitationDto): Citation =>
  dto.doc_id === null
    ? { kind: 'client', number: dto.number, title: dto.title, field: dto.field, quote: dto.quote }
    : {
        kind: 'notice',
        number: dto.number,
        docId: dto.doc_id,
        title: dto.title,
        page: dto.page,
        quote: dto.quote,
      }

export const toMessage = (dto: MessageDto): Message => ({
  messageId: dto.message_id,
  role: dto.role,
  type: dto.type,
  content: dto.content,
  citations: dto.citations.map(toCitation),
  options: dto.options,
  createdAt: dto.created_at,
})

export const toMessagePage = (dto: MessagePageDto): MessagePage => ({
  messages: dto.messages.map(toMessage),
  hasMore: dto.has_more,
  isAnswering: dto.is_answering,
})
