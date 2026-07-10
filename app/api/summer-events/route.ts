import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase'

export const dynamic = 'force-dynamic'

const CHILDREN = ['alex', 'etan', 'ami', 'all']

function cleanRow(body: Record<string, unknown>) {
  const { child, title, hours, start_date, end_date } = body
  if (!title || typeof title !== 'string' || !title.trim()) {
    return { error: 'title is required' }
  }
  if (!child || !CHILDREN.includes(child as string)) {
    return { error: 'child must be one of: ' + CHILDREN.join(', ') }
  }
  if (!start_date || typeof start_date !== 'string') {
    return { error: 'start_date is required' }
  }
  let end = typeof end_date === 'string' && end_date ? end_date : (start_date as string)
  if (end < (start_date as string)) end = start_date as string
  return {
    row: {
      child: child as string,
      title: title.trim(),
      hours: typeof hours === 'string' ? hours.trim() : '',
      start_date: start_date as string,
      end_date: end,
    },
  }
}

export async function GET() {
  const supabase = createServiceClient()
  const { data, error } = await supabase
    .from('summer_events')
    .select('*')
    .order('start_date')

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function POST(request: NextRequest) {
  const body = await request.json()
  const { row, error: validationError } = cleanRow(body)
  if (validationError) return NextResponse.json({ error: validationError }, { status: 400 })

  const supabase = createServiceClient()
  const { data, error } = await supabase.from('summer_events').insert(row).select().single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function PUT(request: NextRequest) {
  const body = await request.json()
  if (!body.id) return NextResponse.json({ error: 'id is required' }, { status: 400 })
  const { row, error: validationError } = cleanRow(body)
  if (validationError) return NextResponse.json({ error: validationError }, { status: 400 })

  const supabase = createServiceClient()
  const { data, error } = await supabase
    .from('summer_events')
    .update(row)
    .eq('id', body.id)
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 })

  const supabase = createServiceClient()
  const { error } = await supabase.from('summer_events').delete().eq('id', id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
