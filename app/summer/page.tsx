'use client'

import { useCallback, useEffect, useState } from 'react'

interface SummerEvent {
  id: string
  child: 'alex' | 'etan' | 'ami' | 'all'
  title: string
  hours: string | null
  start_date: string
  end_date: string
}

const MONTH_NAMES = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר']
const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת']
const CHILD_CLASSES: Record<SummerEvent['child'], { start: string; cont: string }> = {
  alex: { start: 'a0', cont: 'a1' },
  etan: { start: 'e0', cont: 'e1' },
  ami: { start: 'm0', cont: 'm1' },
  all: { start: 'al0', cont: 'al1' },
}
const LEGEND: { child: SummerEvent['child']; label: string; color: string }[] = [
  { child: 'alex', label: 'אלכס', color: '#7F77DD' },
  { child: 'etan', label: 'איתן', color: '#1D9E75' },
  { child: 'ami', label: 'אמי', color: '#EF9F27' },
  { child: 'all', label: 'כולם', color: '#D85A30' },
]
const YEAR = 2026

function dateKey(d: Date) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
}

interface ModalState {
  editing: SummerEvent | null // null = new event
  title: string
  child: SummerEvent['child']
  start: string
  end: string
  hours: string
}

export default function SummerPage() {
  const [events, setEvents] = useState<SummerEvent[]>([])
  const [month, setMonth] = useState(6) // 6 = July, 7 = August
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [modal, setModal] = useState<ModalState | null>(null)
  const [saving, setSaving] = useState(false)

  const loadEvents = useCallback(async () => {
    try {
      const res = await fetch('/api/summer-events')
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'שגיאה בטעינה')
      setEvents(data)
      setLoadError(null)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'שגיאה בטעינה')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadEvents()
  }, [loadEvents])

  function openAdd() {
    const first = dateKey(new Date(YEAR, month, 1))
    setModal({ editing: null, title: '', child: 'alex', start: first, end: first, hours: '' })
  }

  function openEdit(ev: SummerEvent) {
    setModal({
      editing: ev,
      title: ev.title,
      child: ev.child,
      start: ev.start_date,
      end: ev.end_date,
      hours: ev.hours || '',
    })
  }

  async function saveEvent() {
    if (!modal || !modal.title.trim() || !modal.start) return
    setSaving(true)
    try {
      const payload = {
        id: modal.editing?.id,
        child: modal.child,
        title: modal.title.trim(),
        hours: modal.hours.trim(),
        start_date: modal.start,
        end_date: modal.end && modal.end >= modal.start ? modal.end : modal.start,
      }
      const res = await fetch('/api/summer-events', {
        method: modal.editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'שגיאה בשמירה')
      }
      setModal(null)
      await loadEvents()
    } catch (e) {
      alert(e instanceof Error ? e.message : 'שגיאה בשמירה')
    } finally {
      setSaving(false)
    }
  }

  async function deleteEvent() {
    if (!modal?.editing) return
    if (!confirm(`למחוק את האירוע "${modal.editing.title}"?`)) return
    setSaving(true)
    try {
      const res = await fetch(`/api/summer-events?id=${modal.editing.id}`, { method: 'DELETE' })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'שגיאה במחיקה')
      }
      setModal(null)
      await loadEvents()
    } catch (e) {
      alert(e instanceof Error ? e.message : 'שגיאה במחיקה')
    } finally {
      setSaving(false)
    }
  }

  // Build calendar cells for the current month
  const firstDay = new Date(YEAR, month, 1)
  const lastDay = new Date(YEAR, month + 1, 0)
  const cells: { date: Date; otherMonth: boolean }[] = []
  for (let i = 0; i < firstDay.getDay(); i++) {
    cells.push({ date: new Date(YEAR, month, 1 - firstDay.getDay() + i), otherMonth: true })
  }
  for (let d = 1; d <= lastDay.getDate(); d++) {
    cells.push({ date: new Date(YEAR, month, d), otherMonth: false })
  }
  while (cells.length % 7 !== 0) {
    const prev = cells[cells.length - 1].date
    cells.push({ date: new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + 1), otherMonth: true })
  }
  const todayKey = dateKey(new Date())

  return (
    <div className="summer-page" dir="rtl">
      <h1>לוח קיץ {YEAR}</h1>
      <div className="subtitle">אלכס · איתן · אמי</div>

      {loadError && (
        <div className="err-note">
          שגיאה בטעינת האירועים: {loadError}
          {loadError.includes('summer_events') && (
            <div>נראה שהטבלה חסרה — יש להריץ את supabase/summer_schema.sql ב-Supabase.</div>
          )}
        </div>
      )}

      <div className="wrap">
        <div className="top">
          <div className="top-title">{MONTH_NAMES[month]} {YEAR}</div>
          <div className="mnav">
            <button className={'mbtn' + (month === 6 ? ' on' : '')} onClick={() => setMonth(6)}>יולי</button>
            <button className={'mbtn' + (month === 7 ? ' on' : '')} onClick={() => setMonth(7)}>אוגוסט</button>
          </div>
        </div>

        <div className="leg">
          {LEGEND.map(l => (
            <div className="li" key={l.child}>
              <div className="ld" style={{ background: l.color }} />
              {l.label}
            </div>
          ))}
        </div>

        <div className="dnames">
          {DAY_NAMES.map(d => <div className="dn" key={d}>{d}</div>)}
        </div>

        <div className="cgrid">
          {cells.map(({ date, otherMonth }) => {
            const ds = dateKey(date)
            const dayEvents = events.filter(e => ds >= e.start_date && ds <= e.end_date)
            return (
              <div key={ds} className={'cday' + (otherMonth ? ' om' : '') + (ds === todayKey ? ' today' : '')}>
                <div className="dnum">{date.getDate()}</div>
                {dayEvents.map(ev => {
                  const isStart = ds === ev.start_date
                  const isMulti = ev.start_date !== ev.end_date
                  const cls = CHILD_CLASSES[ev.child]
                  let text: string
                  if (isStart) {
                    text = ev.title + (ev.hours ? '\n' + ev.hours : '')
                  } else if (isMulti) {
                    text = ev.title + '...'
                  } else {
                    text = ev.title + (ev.hours ? ' · ' + ev.hours : '')
                  }
                  return (
                    <div
                      key={ev.id}
                      className={'ev ' + (isStart ? cls.start : isMulti ? cls.cont : cls.start)}
                      title="לחץ לעריכה"
                      onClick={() => openEdit(ev)}
                    >
                      {text}
                    </div>
                  )
                })}
              </div>
            )
          })}
        </div>

        <div className="addbar">
          <button className="addbtn" onClick={openAdd}>+ הוסף אירוע</button>
          <span className="addlabel">
            {loading ? 'טוען אירועים...' : 'לחיצה על אירוע קיים — עריכה ומחיקה'}
          </span>
        </div>
      </div>
      <div className="share-note">הלוח משותף — כל שינוי נשמר ונראה לכל המשפחה</div>

      {modal && (
        <div className="modal-wrap open" onClick={e => { if (e.target === e.currentTarget) setModal(null) }}>
          <div className="mdl">
            <div className="mdl-header">
              <h3>{modal.editing ? 'עריכת אירוע' : 'הוסף אירוע'}</h3>
              <button className="close-x" onClick={() => setModal(null)}>×</button>
            </div>
            <div className="frow">
              <label>שם האירוע</label>
              <input
                type="text"
                value={modal.title}
                placeholder="שם הפעילות..."
                onChange={e => setModal({ ...modal, title: e.target.value })}
                autoFocus
              />
            </div>
            <div className="frow">
              <label>ילד</label>
              <select value={modal.child} onChange={e => setModal({ ...modal, child: e.target.value as SummerEvent['child'] })}>
                <option value="alex">אלכס</option>
                <option value="etan">איתן</option>
                <option value="ami">אמי</option>
                <option value="all">כולם</option>
              </select>
            </div>
            <div className="frow">
              <label>מתאריך</label>
              <input type="date" min={`${YEAR}-07-01`} max={`${YEAR}-08-31`} value={modal.start}
                onChange={e => setModal({ ...modal, start: e.target.value })} />
            </div>
            <div className="frow">
              <label>עד תאריך (לאירוע מרובה ימים)</label>
              <input type="date" min={`${YEAR}-07-01`} max={`${YEAR}-08-31`} value={modal.end}
                onChange={e => setModal({ ...modal, end: e.target.value })} />
            </div>
            <div className="frow">
              <label>שעות (אופציונלי)</label>
              <input type="text" value={modal.hours} placeholder="לדוגמה: 08:00-14:00"
                onChange={e => setModal({ ...modal, hours: e.target.value })} />
            </div>
            <div className="mbtns">
              {modal.editing && (
                <button className="btn-delete" onClick={deleteEvent} disabled={saving}>🗑 מחק אירוע</button>
              )}
              <div className="btn-right">
                <button className="bcx" onClick={() => setModal(null)} disabled={saving}>ביטול</button>
                <button className="bsv" onClick={saveEvent} disabled={saving}>{saving ? 'שומר...' : 'שמור'}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <style jsx global>{`
        .summer-page{max-width:960px;margin:0 auto;font-family:system-ui,sans-serif;color:#222;}
        .summer-page h1{font-size:22px;font-weight:600;color:#3C3489;margin-bottom:4px;}
        .summer-page .subtitle{font-size:14px;color:#888;margin-bottom:20px;}
        .summer-page .err-note{background:#fdecea;color:#c0392b;border:1px solid #fcc;border-radius:10px;padding:10px 14px;font-size:13px;margin-bottom:14px;}
        .summer-page .wrap{background:#fff;border-radius:14px;border:1px solid #e5e3f0;overflow:hidden;}
        .summer-page .top{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid #eeecf8;}
        .summer-page .top-title{font-size:17px;font-weight:600;color:#222;}
        .summer-page .mnav{display:flex;gap:6px;}
        .summer-page .mbtn{padding:6px 18px;font-size:13px;font-weight:500;border:1px solid #ccc;border-radius:8px;background:#fff;color:#666;cursor:pointer;transition:all .15s;}
        .summer-page .mbtn.on{background:#534AB7;color:#fff;border-color:#534AB7;}
        .summer-page .leg{display:flex;gap:18px;padding:10px 18px;border-bottom:1px solid #eeecf8;flex-wrap:wrap;}
        .summer-page .li{display:flex;align-items:center;gap:7px;font-size:13px;color:#555;}
        .summer-page .ld{width:12px;height:12px;border-radius:50%;}
        .summer-page .dnames{display:grid;grid-template-columns:repeat(7,1fr);border-bottom:1px solid #eeecf8;background:#faf9fe;direction:ltr;}
        .summer-page .dn{text-align:center;padding:8px 4px;font-size:12px;color:#888;font-weight:500;}
        .summer-page .cgrid{display:grid;grid-template-columns:repeat(7,1fr);direction:ltr;}
        .summer-page .cday{min-height:115px;padding:6px 5px 5px;border-left:1px solid #eeecf8;border-bottom:1px solid #eeecf8;overflow:hidden;direction:rtl;}
        .summer-page .cday:nth-child(7n){border-left:none;}
        .summer-page .dnum{font-size:12px;font-weight:600;color:#999;margin-bottom:3px;display:inline-flex;align-items:center;justify-content:center;width:23px;height:23px;}
        .summer-page .cday.today .dnum{background:#534AB7;color:#fff;border-radius:50%;font-size:11px;}
        .summer-page .cday.om{background:#faf9fc;}
        .summer-page .cday.om .dnum{opacity:0.3;}
        .summer-page .ev{font-size:11px;padding:3px 6px;border-radius:5px;margin-bottom:3px;line-height:1.4;white-space:pre-line;word-break:break-word;cursor:pointer;position:relative;transition:filter .15s;}
        .summer-page .ev:hover{filter:brightness(0.93);}
        .summer-page .ev:hover::after{content:'✎';position:absolute;left:4px;top:2px;font-size:10px;opacity:0.6;}
        .summer-page .a0{background:#EEEDFE;color:#3C3489;}
        .summer-page .a1{background:#f4f3fd;color:#534AB7;border-right:3px solid #AFA9EC;padding-right:4px;}
        .summer-page .e0{background:#E1F5EE;color:#085041;}
        .summer-page .e1{background:#f0fbf6;color:#0F6E56;border-right:3px solid #5DCAA5;padding-right:4px;}
        .summer-page .m0{background:#FFF3DC;color:#633806;}
        .summer-page .m1{background:#fffaed;color:#854F0B;border-right:3px solid #FAC775;padding-right:4px;}
        .summer-page .al0{background:#FAECE7;color:#712B13;}
        .summer-page .al1{background:#fdf5f2;color:#993C1D;border-right:3px solid #F0997B;padding-right:4px;}
        .summer-page .addbar{padding:12px 18px;border-top:1px solid #eeecf8;display:flex;align-items:center;gap:12px;background:#faf9fe;}
        .summer-page .addbtn{display:flex;align-items:center;gap:7px;padding:8px 18px;font-size:14px;background:#534AB7;color:#fff;border:none;border-radius:8px;cursor:pointer;font-weight:500;}
        .summer-page .addbtn:hover{background:#3C3489;}
        .summer-page .addlabel{font-size:13px;color:#999;}
        .summer-page .modal-wrap{display:none;position:fixed;inset:0;background:rgba(60,52,137,.25);z-index:100;align-items:center;justify-content:center;}
        .summer-page .modal-wrap.open{display:flex;}
        .summer-page .mdl{background:#fff;border-radius:14px;border:1px solid #ddd;padding:24px 26px;width:400px;max-width:95vw;}
        .summer-page .mdl-header{display:flex;align-items:center;justify-content:space-between;margin-bottom:18px;}
        .summer-page .mdl-header h3{font-size:16px;font-weight:600;color:#3C3489;}
        .summer-page .mdl-header .close-x{background:none;border:none;font-size:20px;cursor:pointer;color:#aaa;line-height:1;}
        .summer-page .frow{margin-bottom:13px;}
        .summer-page .frow label{display:block;font-size:13px;color:#666;margin-bottom:4px;font-weight:500;}
        .summer-page .frow input,.summer-page .frow select{width:100%;padding:8px 10px;border:1px solid #ddd;border-radius:8px;font-size:14px;font-family:inherit;color:#222;background:#fff;}
        .summer-page .frow input:focus,.summer-page .frow select:focus{outline:none;border-color:#7F77DD;}
        .summer-page .mbtns{display:flex;gap:8px;justify-content:space-between;margin-top:18px;align-items:center;}
        .summer-page .btn-delete{padding:8px 14px;font-size:13px;border:1px solid #fcc;border-radius:8px;background:#fff8f8;color:#c0392b;cursor:pointer;}
        .summer-page .btn-delete:hover{background:#fdecea;}
        .summer-page .btn-right{display:flex;gap:8px;margin-right:auto;}
        .summer-page .bcx{padding:8px 18px;font-size:14px;border:1px solid #ddd;border-radius:8px;background:#fff;color:#666;cursor:pointer;}
        .summer-page .bsv{padding:8px 18px;font-size:14px;border:none;border-radius:8px;background:#534AB7;color:#fff;cursor:pointer;font-weight:500;}
        .summer-page .bsv:hover{background:#3C3489;}
        .summer-page .share-note{font-size:12px;color:#aaa;margin-top:8px;text-align:center;}
        @media(max-width:600px){
          .summer-page .cday{min-height:80px;}
          .summer-page .ev{font-size:10px;}
          .summer-page .dnum{font-size:11px;}
          .summer-page .dn{font-size:10px;padding:6px 2px;}
        }
      `}</style>
    </div>
  )
}
