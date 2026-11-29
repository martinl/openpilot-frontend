type WebkitDoc = Document & {
  webkitFullscreenElement?: Element | null
  webkitExitFullscreen?: () => void
}

type WebkitEl = HTMLElement & {
  webkitRequestFullscreen?: () => void
}

type WebkitVideo = HTMLVideoElement & {
  webkitEnterFullscreen?: () => void
}

export const isFullscreenActive = (): boolean => {
  const doc = document as WebkitDoc
  return Boolean(document.fullscreenElement ?? doc.webkitFullscreenElement)
}

export const requestElementFullscreen = (el: HTMLElement, video?: HTMLVideoElement | null): void => {
  const target = el as WebkitEl
  if (target.requestFullscreen) {
    void target.requestFullscreen().catch(() => undefined)
  } else if (target.webkitRequestFullscreen) {
    target.webkitRequestFullscreen()
  } else if (video && (video as WebkitVideo).webkitEnterFullscreen) {
    ;(video as WebkitVideo).webkitEnterFullscreen?.()
  }
}

export const exitElementFullscreen = (): void => {
  const doc = document as WebkitDoc
  if (document.exitFullscreen) {
    void document.exitFullscreen().catch(() => undefined)
  } else if (doc.webkitExitFullscreen) {
    doc.webkitExitFullscreen()
  }
}

export const addFullscreenChangeListener = (listener: () => void): (() => void) => {
  document.addEventListener('fullscreenchange', listener)
  document.addEventListener('webkitfullscreenchange', listener)
  return () => {
    document.removeEventListener('fullscreenchange', listener)
    document.removeEventListener('webkitfullscreenchange', listener)
  }
}
