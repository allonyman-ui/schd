'use client'

import { useEffect, useRef, useState } from 'react'

// The planner is a standalone page in /public/internship/app.html.
// The frame grows with the page inside it instead of scrolling on its own.
export default function InternshipPage() {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [height, setHeight] = useState(1600)

  useEffect(() => {
    const frame = frameRef.current
    if (!frame) return
    let observer: ResizeObserver | null = null

    function measure() {
      const doc = frame?.contentDocument
      if (!doc?.body) return
      setHeight(Math.max(600, Math.ceil(doc.documentElement.scrollHeight)))
      observer?.disconnect()
      observer = new ResizeObserver(() => setHeight(Math.max(600, Math.ceil(doc.documentElement.scrollHeight))))
      observer.observe(doc.body)
    }

    frame.addEventListener('load', measure)
    if (frame.contentDocument?.readyState === 'complete') measure()
    return () => {
      frame.removeEventListener('load', measure)
      observer?.disconnect()
    }
  }, [])

  return (
    <iframe
      ref={frameRef}
      src="/internship/app.html"
      title="תכנון ימי חופשה בהתמחות"
      className="w-full border-0 rounded-xl bg-white block"
      style={{ height }}
    />
  )
}
