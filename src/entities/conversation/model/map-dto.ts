// 계약 응답(kebab-case)을 화면용 타입(camelCase)으로 바꾸는 곳. 키 형식이 바뀌면 여기만 고친다.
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
  conversationId: dto['conversation-id'],
  title: dto.title,
  updatedAt: dto['updated-at'],
})

const toCitation = (dto: CitationDto): Citation => ({
  number: dto.number,
  docId: dto['doc-id'],
  title: dto.title,
  page: dto.page,
  quote: dto.quote,
})

export const toMessage = (dto: MessageDto): Message => ({
  messageId: dto['message-id'],
  role: dto.role,
  type: dto.type,
  content: dto.content,
  citations: dto.citations.map(toCitation),
  options: dto.options,
  createdAt: dto['created-at'],
})

export const toMessagePage = (dto: MessagePageDto): MessagePage => ({
  messages: dto.messages.map(toMessage),
  hasMore: dto['has-more'],
})
