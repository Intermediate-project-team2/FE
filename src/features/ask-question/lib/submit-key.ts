type KeyInfo = {
  key: string
  shiftKey: boolean
  /** 한글 같은 조합 입력 중인지 (KeyboardEvent.isComposing) */
  isComposing: boolean
  /** Safari는 조합 중 keydown에 isComposing 대신 keyCode 229를 준다 */
  keyCode: number
}

/** 질문창에서 이 키를 누르면 보내는지. Enter는 보내고, Shift+Enter는 줄바꿈, 조합을 끝내는 Enter는 무시한다. */
export function isSubmitKey({ key, shiftKey, isComposing, keyCode }: KeyInfo) {
  return key === 'Enter' && !shiftKey && !isComposing && keyCode !== 229
}
