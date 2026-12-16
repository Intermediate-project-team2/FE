// 목 대화 저장소. 새로고침해도 남도록 localStorage에 둔다 (docs/architecture.md 3장 "목 API").
import type { Conversation } from '@/entities/conversation'

const STORAGE_KEY = 'team2-mock-threads'

/** 처음 켰을 때 사이드바가 비어 보이지 않게 넣는 견본 대화 */
const SEED: Conversation[] = [
  {
    id: 'seed-eval',
    title: '이 공고의 기술 평가 배점이 어떻게 돼?',
    created_at: '2026-12-15T09:00:00.000Z',
    updated_at: '2026-12-15T09:00:00.000Z',
  },
  {
    id: 'seed-budget',
    title: '사업 예산과 계약 기간을 알려 줘',
    created_at: '2026-12-14T09:00:00.000Z',
    updated_at: '2026-12-14T09:00:00.000Z',
  },
]

function load(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as Conversation[]
  } catch {
    // 저장소를 못 쓰면 견본만 보여 준다.
  }
  return SEED
}

function save(threads: Conversation[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(threads))
  } catch {
    // 저장에 실패해도 이번 응답은 준다.
  }
}

/** 최근에 바뀐 것부터 */
export function listThreads(): Conversation[] {
  return [...load()].sort((a, b) => b.updated_at.localeCompare(a.updated_at))
}

export function findThread(id: string): Conversation | undefined {
  return load().find((thread) => thread.id === id)
}

export function addThread(question: string): Conversation {
  const now = new Date().toISOString()
  const thread: Conversation = {
    id: crypto.randomUUID(),
    title: question,
    created_at: now,
    updated_at: now,
  }
  save([thread, ...load()])
  return thread
}
