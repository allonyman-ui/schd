'use client'

import { useRef, useState, useEffect } from 'react'
import type { TripMedia } from '@/lib/trip-media'

const W = 1280
const H = 720
const FADE_MS = 380

interface Props {
  tripId: string
  tripTitle: string
  onClose: () => void
}

type Status = 'loading' | 'idle' | 'generating' | 'done'

export default function VideoClipCreator({ tripId, tripTitle, onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const abortRef = useRef(false)

  const [allItems, setAllItems] = useState<TripMedia[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [photoDuration, setPhotoDuration] = useState(3)
  const [includeTitle, setIncludeTitle] = useState(true)
  const [status, setStatus] = useState<Status>('loading')
  const [progress, setProgress] = useState(0)
  const [progressLabel, setProgressLabel] = useState('')
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [outputMime, setOutputMime] = useState('video/webm')

  // Load all trip media on open
  useEffect(() => {
    const params = new URLSearchParams({ trip_id: tripId, page: '1', pageSize: '500' })
    fetch(`/api/trip-media?${params}`)
      .then(r => r.json())
      .then(data => {
        const items: TripMedia[] = data.items ?? []
        setAllItems(items)
        setSelected(new Set(items.map(i => i.id)))
        setStatus('idle')
      })
  }, [tripId])

  const toggleItem = (id: string) =>
    setSelected((s: Set<string>) => {
      const n = new Set(s)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })

  const toggleAll = () =>
    setSelected((s: Set<string>) => s.size === allItems.length ? new Set<string>() : new Set(allItems.map((i: TripMedia) => i.id)))

  async function generate() {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    abortRef.current = false
    setStatus('generating')
    setProgress(0)
    setVideoUrl(null)

    // Pick the best supported codec — prefer MP4, fallback to WebM
    const mime =
      ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']
        .find(t => { try { return MediaRecorder.isTypeSupported(t) } catch { return false } })
      ?? 'video/webm'
    setOutputMime(mime)

    const stream = canvas.captureStream(30)
    const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 })
    const chunks: Blob[] = []
    recorder.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data) }

    const recordingDone = new Promise<string>(res => {
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: mime })
        res(URL.createObjectURL(blob))
      }
    })

    // Draw image or video element covering the canvas (object-fit: cover)
    function drawCover(src: CanvasImageSource) {
      const sw = src instanceof HTMLVideoElement ? src.videoWidth  : (src as HTMLImageElement).naturalWidth
      const sh = src instanceof HTMLVideoElement ? src.videoHeight : (src as HTMLImageElement).naturalHeight
      if (!sw || !sh) return
      const scale = Math.max(W / sw, H / sh)
      ctx!.drawImage(src, (W - sw * scale) / 2, (H - sh * scale) / 2, sw * scale, sh * scale)
    }

    // Animate for `ms` ms, calling fn(t) on each frame where t: 0→1
    // Returns false if aborted mid-way
    function anim(ms: number, fn: (t: number) => void): Promise<boolean> {
      return new Promise(res => {
        const t0 = performance.now()
        function tick() {
          if (abortRef.current) { res(false); return }
          const t = Math.min((performance.now() - t0) / ms, 1)
          fn(t)
          t < 1 ? requestAnimationFrame(tick) : res(true)
        }
        requestAnimationFrame(tick)
      })
    }

    // Fade current canvas content to black
    function fadeOut(): Promise<boolean> {
      const snap = ctx!.getImageData(0, 0, W, H)
      return anim(FADE_MS, t => {
        ctx!.putImageData(snap, 0, 0)
        ctx!.fillStyle = `rgba(0,0,0,${t})`
        ctx!.fillRect(0, 0, W, H)
      })
    }

    // ── Start ──────────────────────────────────────────────────────
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, W, H)
    recorder.start(200)
    await new Promise(r => setTimeout(r, 100))

    // Title card
    if (includeTitle) {
      setProgressLabel('כותרת...')
      const drawTitle = (alpha: number) => {
        ctx.fillStyle = '#000'
        ctx.fillRect(0, 0, W, H)
        ctx.save()
        ctx.globalAlpha = alpha
        ctx.fillStyle = '#fff'
        ctx.font = `bold ${Math.round(H * 0.09)}px system-ui,-apple-system,Arial`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(tripTitle, W / 2, H / 2)
        ctx.restore()
      }
      const ok = await anim(700, t => drawTitle(t))          // fade in
      if (ok) await anim(1600, () => drawTitle(1))            // hold
      await fadeOut()                                          // fade out
    }

    // ── Media items ────────────────────────────────────────────────
    const queue = allItems.filter((i: TripMedia) => selected.has(i.id))

    for (let idx = 0; idx < queue.length; idx++) {
      if (abortRef.current) break
      const item = queue[idx]
      setProgress(Math.round((idx / queue.length) * 90))
      setProgressLabel(item.original_filename ?? (item.media_type === 'photo' ? 'תמונה' : 'וידאו'))

      if (item.media_type === 'photo') {
        const img = await new Promise<HTMLImageElement | null>(res => {
          const el = new Image()
          el.crossOrigin = 'anonymous'
          el.onload  = () => res(el)
          el.onerror = () => res(null)
          el.src = item.public_url
        })

        if (img) {
          // Ken Burns: alternate zoom direction each photo
          const zoomIn = idx % 2 === 0
          await anim(photoDuration * 1000, t => {
            const extra = 1 + (zoomIn ? t : 1 - t) * 0.07
            ctx.fillStyle = '#000'
            ctx.fillRect(0, 0, W, H)
            ctx.save()
            ctx.translate(W / 2, H / 2)
            ctx.scale(extra, extra)
            ctx.translate(-W / 2, -H / 2)
            drawCover(img)
            ctx.restore()
          })
        }
      } else {
        // Video: pipe frames to canvas while it plays
        await new Promise<void>(res => {
          const vid = document.createElement('video')
          vid.crossOrigin = 'anonymous'
          vid.muted = true
          vid.playsInline = true
          vid.src = item.public_url

          let raf = 0
          function frame() {
            if (abortRef.current || vid.ended) { cancelAnimationFrame(raf); res(); return }
            ctx!.fillStyle = '#000'
            ctx!.fillRect(0, 0, W, H)
            if (vid.readyState >= 2) drawCover(vid)
            raf = requestAnimationFrame(frame)
          }

          vid.oncanplay = () => vid.play().then(() => { raf = requestAnimationFrame(frame) })
          vid.onended   = () => { cancelAnimationFrame(raf); res() }
          vid.onerror   = () => res()
          vid.load()
        })
      }

      // Fade to black between items (but not after the last one)
      if (idx < queue.length - 1 && !abortRef.current) {
        await fadeOut()
      }
    }

    // Final black frame
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, W, H)
    await new Promise(r => setTimeout(r, 300))

    setProgress(100)
    recorder.stop()

    const url = await recordingDone
    if (abortRef.current) {
      URL.revokeObjectURL(url)
      setStatus('idle')
    } else {
      setVideoUrl(url)
      setStatus('done')
    }
  }

  const ext = outputMime.startsWith('video/mp4') ? 'mp4' : 'webm'
  const selectedCount = selected.size

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex flex-col"
      style={{ background: 'linear-gradient(160deg,#050e1e 0%,#091629 60%,#040d1a 100%)' }}
    >
      {/* Off-screen canvas used for rendering */}
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        style={{ position: 'absolute', left: '-9999px', top: 0 }}
      />

      {/* ── Header ── */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-3 border-b border-white/10 shrink-0">
        <button
          onClick={onClose}
          className="w-9 h-9 flex items-center justify-center rounded-full bg-white/10 text-white shrink-0 text-lg"
        >
          ✕
        </button>
        <h2 className="flex-1 text-white font-bold text-lg">יצירת קליפ וידאו</h2>
        {status === 'done' && videoUrl && (
          <a
            href={videoUrl}
            download={`${tripTitle}.${ext}`}
            className="px-4 py-2 rounded-full text-sm font-bold text-black shrink-0"
            style={{ background: '#22c55e' }}
          >
            ⬇ הורד
          </a>
        )}
      </div>

      {/* ── Body ── */}
      <div className="flex-1 overflow-y-auto min-h-0">

        {/* Loading skeleton */}
        {status === 'loading' && (
          <div className="flex items-center justify-center py-24">
            <div className="w-8 h-8 border-2 border-white/20 border-t-white/70 rounded-full animate-spin" />
          </div>
        )}

        {/* Settings + media picker */}
        {status === 'idle' && (
          <>
            {/* Settings */}
            <div className="px-4 py-4 space-y-4 border-b border-white/10">
              <div className="flex items-center gap-3">
                <span className="text-white/60 text-sm" style={{ minWidth: '8rem' }}>משך כל תמונה</span>
                <input
                  type="range" min={1} max={6} step={0.5}
                  value={photoDuration}
                  onChange={e => setPhotoDuration(Number(e.target.value))}
                  className="flex-1 accent-blue-500"
                />
                <span className="text-white text-sm font-bold w-10 text-left">{photoDuration}ש׳</span>
              </div>
              <label className="flex items-center gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeTitle}
                  onChange={e => setIncludeTitle(e.target.checked)}
                  className="w-4 h-4 accent-blue-500 rounded"
                />
                <span className="text-white/60 text-sm">הוסף כותרת בהתחלה — &quot;{tripTitle}&quot;</span>
              </label>
            </div>

            {/* Media selector */}
            <div className="px-4 py-3">
              <div className="flex items-center justify-between mb-3">
                <span className="text-white/40 text-xs">{selectedCount} מתוך {allItems.length} פריטים נבחרו</span>
                <button
                  onClick={toggleAll}
                  className="text-blue-400 text-xs hover:text-blue-300 transition-colors"
                >
                  {selectedCount === allItems.length ? 'בטל הכל' : 'בחר הכל'}
                </button>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                {allItems.map(item => {
                  const on = selected.has(item.id)
                  return (
                    <button
                      key={item.id}
                      onClick={() => toggleItem(item.id)}
                      className="relative rounded-lg overflow-hidden transition-all"
                      style={{ aspectRatio: '1 / 1', outline: on ? '2px solid #3b82f6' : '2px solid transparent', outlineOffset: '-2px' }}
                    >
                      {item.media_type === 'photo' ? (
                        <img
                          src={`${item.public_url}?width=120&height=120&resize=cover&quality=65`}
                          alt=""
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full bg-gray-800/80 flex flex-col items-center justify-center gap-1">
                          <span className="text-2xl">🎬</span>
                          {item.duration_sec != null && (
                            <span className="text-white/40 text-[10px]">
                              {Math.floor(item.duration_sec / 60)}:{String(Math.round(item.duration_sec % 60)).padStart(2, '0')}
                            </span>
                          )}
                        </div>
                      )}
                      {/* Dim overlay when deselected */}
                      <div
                        className="absolute inset-0 transition-opacity"
                        style={{ background: 'rgba(0,0,0,0.5)', opacity: on ? 0 : 1 }}
                      />
                      {/* Checkmark badge */}
                      {on && (
                        <div className="absolute bottom-1 left-1 w-4 h-4 rounded-full bg-blue-500 flex items-center justify-center">
                          <span className="text-white text-[9px] font-black">✓</span>
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          </>
        )}

        {/* Generating */}
        {status === 'generating' && (
          <div className="flex flex-col items-center justify-center gap-8 py-20 px-8">
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center text-4xl"
              style={{ background: 'rgba(59,130,246,0.15)', border: '2px solid rgba(59,130,246,0.3)' }}
            >
              🎬
            </div>
            <div className="w-full max-w-sm space-y-3 text-center">
              <p className="text-white font-bold text-lg">מעבד את הקליפ...</p>
              <div className="h-2.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${progress}%`,
                    background: 'linear-gradient(90deg,#2563eb,#7c3aed)',
                  }}
                />
              </div>
              <div className="flex justify-between text-xs text-white/40 px-0.5">
                <span className="truncate max-w-[200px]">{progressLabel}</span>
                <span>{progress}%</span>
              </div>
            </div>
            <p className="text-white/30 text-xs text-center max-w-xs">
              הדפדפן מרנדר את הסרטון ישירות — אל תסגור את הדף
            </p>
            <button
              onClick={() => { abortRef.current = true }}
              className="text-red-400/70 text-sm hover:text-red-400 transition-colors"
            >
              ביטול
            </button>
          </div>
        )}

        {/* Done */}
        {status === 'done' && videoUrl && (
          <div className="flex flex-col items-center gap-5 p-4">
            <video
              src={videoUrl}
              controls
              playsInline
              className="w-full max-w-2xl rounded-2xl shadow-2xl"
              style={{ background: '#000', aspectRatio: '16/9' }}
            />
            <div className="text-center space-y-3">
              <p className="text-green-400 font-bold text-lg">הקליפ מוכן! 🎉</p>
              <p className="text-white/40 text-sm">לחץ &quot;הורד&quot; בפינה הימנית למעלה</p>
              <button
                onClick={() => { setStatus('idle'); setVideoUrl(null) }}
                className="text-blue-400 text-sm hover:text-blue-300 transition-colors"
              >
                ← יצירת קליפ חדש
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Footer: Generate button ── */}
      {status === 'idle' && (
        <div className="px-4 py-4 border-t border-white/10 shrink-0">
          <button
            onClick={generate}
            disabled={selectedCount === 0}
            className="w-full py-3.5 rounded-2xl font-bold text-white text-base transition-all disabled:opacity-40"
            style={{
              background: selectedCount > 0
                ? 'linear-gradient(135deg,#2563eb 0%,#7c3aed 100%)'
                : 'rgba(255,255,255,0.08)',
            }}
          >
            🎬 צור קליפ ({selectedCount} פריטים)
          </button>
        </div>
      )}
    </div>
  )
}
