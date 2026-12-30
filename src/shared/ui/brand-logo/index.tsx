import { useTheme } from '../../lib/theme'
import { cn } from '../../lib/utils'
import logoDark from './jadu-logo-dark.webp'
import logoLight from './jadu-logo.webp'

/** 로고 원본 비율(2554 × 980)을 줄인 파일 크기. 그림이 늦게 와도 자리가 흔들리지 않게 적는다 */
const WIDTH = 251
const HEIGHT = 96

/**
 * 서비스 로고 JADU (phase 24, design-system 6장): 캐릭터 + JADU 글자. 높이는 쓰는 곳이 `className`으로 정하고 너비는 비율을 따른다.
 * 밝은 테마는 진한 글자, 어두운 테마는 크림색 글자 그림이다. 테마가 앱 설정이라 `<picture>`의 `prefers-color-scheme`이 아니라
 * 적용된 테마(`resolvedTheme`)로 한 장만 그린다(두 장을 CSS로 숨기면 링크 이름에 "JADU"가 두 번 들어갈 수 있다).
 * 파일은 화면에서 가장 크게 쓰는 높이(로그인 48px)의 2배로 줄인 무손실 WebP다.
 */
export function BrandLogo({ className }: { className?: string }) {
  const { resolvedTheme } = useTheme()
  return (
    <img
      src={resolvedTheme === 'dark' ? logoDark : logoLight}
      alt="JADU"
      width={WIDTH}
      height={HEIGHT}
      className={cn('w-auto', className)}
    />
  )
}
