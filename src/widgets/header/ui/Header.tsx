import { Link } from 'react-router'

import { ThemeToggle } from '@/features/theme-toggle'

export function Header() {
  return (
    <header className="border-b">
      <div className="mx-auto flex h-16 max-w-320 items-center justify-between px-4 md:px-10">
        {/* 로고가 정해지기 전까지 서비스명을 워드마크로 쓴다. */}
        <Link to="/" className="font-display text-h3 font-semibold no-underline">
          team2
        </Link>
        <div className="flex items-center gap-1">
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}
