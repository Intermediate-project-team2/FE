import { createCn } from 'cn/config'

/**
 * 클래스 합치기 (clsx + tailwind-merge). 우리 @theme 토큰을 알려 준다 (src/app/styles/index.css).
 * 알려 주지 않으면 text-label 같은 글자 크기를 색으로 보고, 색 클래스와 같이 쓸 때 지운다 (리뷰 02).
 * 글자 스타일이나 그림자 토큰을 더하면 여기에도 더한다.
 */
export const cn = createCn({
  extend: {
    theme: {
      text: ['display', 'h1', 'h2', 'h3', 'body-lg', 'body', 'label', 'caption'],
      shadow: ['float'],
    },
  },
})
