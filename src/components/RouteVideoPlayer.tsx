import { Show, createEffect, createResource, createSignal, on, onCleanup, onMount, type VoidComponent } from 'solid-js'
import clsx from 'clsx'

import { getQCameraStreamUrl } from '~/api/route'
import IconButton from '~/components/material/IconButton'
import { formatVideoTime } from '~/utils/format'
import { addFullscreenChangeListener, exitElementFullscreen, isFullscreenActive, requestElementFullscreen } from '~/utils/fullscreen'
import type Hls from '~/utils/hls'

type RouteVideoPlayerProps = {
  class?: string
  routeName: string
  selection: { startTime: number; endTime: number | undefined }
  onProgress: (seekTime: number) => void
  ref: (el?: HTMLVideoElement) => void
}

const ERROR_MISSING_SEGMENT = 'This video segment has not uploaded yet or has been deleted.'
const ERROR_UNSUPPORTED_BROWSER = 'This browser does not support Media Source Extensions API.'

const NATIVE_HLS_SPEEDS: readonly number[] = [1, 2]
const MSE_HLS_SPEEDS: readonly number[] = [1, 2, 4, 8]

const isEditableTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

const RouteVideoPlayer: VoidComponent<RouteVideoPlayerProps> = (props) => {
  const routeName = () => props.routeName
  const [streamUrl] = createResource(routeName, getQCameraStreamUrl)
  const [hls, setHls] = createSignal<Hls | null>()
  let containerRef!: HTMLDivElement
  let video!: HTMLVideoElement
  let controls!: HTMLDivElement

  const [isPlaying, setIsPlaying] = createSignal(true)
  const [playbackRate, setPlaybackRate] = createSignal<number>(1)
  const [muted, setMuted] = createSignal(true)
  const [fullscreen, setFullscreen] = createSignal(false)
  const [currentTime, setCurrentTime] = createSignal(0)
  const [duration, setDuration] = createSignal(0)
  const [videoLoading, setVideoLoading] = createSignal(true)
  const [errorMessage, setErrorMessage] = createSignal<string>('')

  const speeds = () => (hls() ? MSE_HLS_SPEEDS : NATIVE_HLS_SPEEDS)

  const applySpeed = (next: number) => {
    setPlaybackRate(next)
    video.playbackRate = next
    const player = hls()
    if (player) player.config.maxBufferLength = Math.max(90, 45 * next)
  }

  const cycleSpeed = (e: Event) => {
    e.stopPropagation()
    const list = speeds()
    const next = list[(list.indexOf(playbackRate()) + 1) % list.length]
    applySpeed(next)
  }

  const toggleMute = (e?: Event) => {
    e?.stopPropagation()
    const next = !muted()
    setMuted(next)
    video.muted = next
  }

  const toggleFullscreen = (e?: Event) => {
    e?.stopPropagation()
    if (isFullscreenActive()) {
      exitElementFullscreen()
    } else {
      requestElementFullscreen(containerRef, video)
    }
  }

  const onLoadedData = () => {
    setVideoLoading(false)
    setErrorMessage('')
    // A reloaded <video> source resets its rate to 1; reapply the selection.
    video.playbackRate = playbackRate()
  }
  const onError = () => {
    setErrorMessage(ERROR_MISSING_SEGMENT)
    setVideoLoading(false)
  }
  const updateProgress = () => props.onProgress?.(video.currentTime)
  const updateProgressContinuously = () => {
    if (!video || video.paused) return
    updateProgress()
    requestAnimationFrame(updateProgressContinuously)
  }
  const startProgressTracking = () => {
    requestAnimationFrame(updateProgressContinuously)
  }

  const togglePlayback = () => {
    if (video.paused) {
      void video.play()
    } else {
      video.pause()
    }
  }
  const onClick = (e: Event) => {
    e.preventDefault()
    togglePlayback()
  }

  const onTimeUpdate = (e: Event) => {
    setCurrentTime((e.currentTarget as HTMLVideoElement).currentTime)

    // If there is a selection, loop within it
    if (currentTime() < props.selection.startTime) {
      video.currentTime = props.selection.startTime
    } else if (props.selection.endTime !== undefined) {
      if (currentTime() > props.selection.endTime) {
        video.currentTime = props.selection.startTime
      }
    }

    if (video.paused) updateProgress()
  }
  const onLoadedMetadata = () => setDuration(Math.ceil(video.duration))
  const onPlay = () => {
    setIsPlaying(true)
    startProgressTracking()
  }
  const onPause = () => setIsPlaying(false)
  const onEnded = () => setIsPlaying(false)
  const onStalled = () => {
    if (!isPlaying()) return
    void video.play()
  }

  onMount(() => {
    if (props.selection.startTime > 0) {
      video.currentTime = props.selection.startTime
    }

    props.ref?.(video)

    controls.addEventListener('click', onClick)
    video.addEventListener('timeupdate', onTimeUpdate)
    video.addEventListener('loadedmetadata', onLoadedMetadata)
    video.addEventListener('play', onPlay)
    video.addEventListener('pause', onPause)
    video.addEventListener('ended', onEnded)
    video.addEventListener('stalled', onStalled)
    video.addEventListener('loadeddata', onLoadedData)
    video.addEventListener('error', onError)

    const removeFullscreenListener = addFullscreenChangeListener(() => setFullscreen(isFullscreenActive()))
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isEditableTarget(e.target)) return
      switch (e.key) {
        case ' ':
        case 'k':
          e.preventDefault()
          togglePlayback()
          break
        case 'ArrowLeft':
        case 'j':
          e.preventDefault()
          video.currentTime = Math.max(0, video.currentTime - (e.key === 'j' ? 10 : 5))
          break
        case 'ArrowRight':
        case 'l':
          e.preventDefault()
          video.currentTime = Math.min(video.duration || Infinity, video.currentTime + (e.key === 'l' ? 10 : 5))
          break
        case '[': {
          const list = speeds()
          const idx = list.indexOf(playbackRate())
          if (idx > 0) applySpeed(list[idx - 1])
          break
        }
        case ']': {
          const list = speeds()
          const idx = list.indexOf(playbackRate())
          if (idx >= 0 && idx < list.length - 1) applySpeed(list[idx + 1])
          break
        }
        case 'm':
          toggleMute()
          break
        case 'f':
          toggleFullscreen()
          break
      }
    }
    document.addEventListener('keydown', onKeyDown)

    onCleanup(() => {
      document.removeEventListener('keydown', onKeyDown)
      removeFullscreenListener()
      controls.removeEventListener('click', onClick)
      video.removeEventListener('timeupdate', onTimeUpdate)
      video.removeEventListener('loadedmetadata', onLoadedMetadata)
      video.removeEventListener('play', onPlay)
      video.removeEventListener('pause', onPause)
      video.removeEventListener('ended', onEnded)
      video.removeEventListener('stalled', onStalled)
      video.removeEventListener('loadeddata', onLoadedData)
      video.removeEventListener('error', onError)
      props.ref?.(video)
    })

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      setHls(null)
    } else if ('MediaSource' in window) {
      import('~/utils/hls').then((Hls) => {
        const player = Hls.createHls()
        player.attachMedia(video)
        setHls(player)

        // Hls error handler
        const { Events, ErrorTypes } = Hls.default
        player.on(Events.ERROR, (_, data) => {
          if (data.fatal && data.type === ErrorTypes.NETWORK_ERROR) onError()
        })
      })
      onCleanup(() => hls()?.destroy())
    } else {
      setHls(null)
      console.error('Browser does not support Media Source Extensions API')
      setErrorMessage(ERROR_UNSUPPORTED_BROWSER)
    }
  })

  // State reset on route change
  createEffect(
    on(routeName, () => {
      setVideoLoading(true)
      setErrorMessage('')
    }),
  )

  createEffect(() => {
    const url = streamUrl()
    const player = hls()
    if (!url || player === undefined) return

    if (player) {
      player.loadSource(url)
    } else {
      video.src = url
    }
  })

  return (
    <div
      ref={containerRef}
      class={clsx(
        'relative flex aspect-[241/151] items-center justify-center self-stretch overflow-hidden rounded-t-md bg-surface-container-low isolate',
        fullscreen() && 'rounded-none bg-black',
        props.class,
      )}
    >
      {/* Video as background */}
      <div class="absolute inset-0 -z-10">
        <video
          ref={video}
          class={clsx('size-full', fullscreen() ? 'object-contain' : 'object-cover')}
          data-testid="route-video"
          autoplay
          muted={muted()}
          controls={false}
          playsinline
          loop
          disablepictureinpicture
        />
      </div>

      {/* Loading animation */}
      <Show when={videoLoading()}>
        <div class="absolute inset-0 z-0 skeleton-loader" />
      </Show>

      {/* Error message */}
      <Show when={errorMessage()}>
        <div class="absolute inset-0 z-0 flex flex-col items-center justify-center gap-1">
          <IconButton name="error" />
          <span class="w-[90%] text-center text-wrap">{errorMessage()}</span>
        </div>
      </Show>

      {/* Controls overlay */}
      <div class="absolute inset-0 flex items-end" ref={controls}>
        {/* Controls background gradient */}
        <div class="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/50 to-transparent" />

        {/* Controls container */}
        <div class="relative flex w-full items-center gap-2 px-2 pb-3">
          <IconButton name={isPlaying() ? 'pause' : 'play_arrow'} title={isPlaying() ? 'Pause (k)' : 'Play (k)'} filled />

          <div class="font-mono text-sm text-on-surface">
            {formatVideoTime(currentTime())} / {formatVideoTime(duration())}
          </div>

          <div class="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={cycleSpeed}
              title="Playback speed ([ / ])"
              class="min-w-11 rounded-lg bg-black/40 px-2.5 py-1 font-mono text-sm text-on-surface transition-colors hover:bg-black/60"
            >
              {playbackRate()}x
            </button>
            <IconButton
              name={muted() ? 'volume_off' : 'volume_up'}
              title={muted() ? 'Unmute audio (m)' : 'Mute audio (m)'}
              onClick={toggleMute}
            />
            <IconButton
              name={fullscreen() ? 'fullscreen_exit' : 'fullscreen'}
              title={fullscreen() ? 'Exit fullscreen (f)' : 'Fullscreen (f)'}
              onClick={toggleFullscreen}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export default RouteVideoPlayer
