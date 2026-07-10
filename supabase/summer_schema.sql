-- Summer 2026 board (לוח קיץ) — run once in Supabase SQL Editor
CREATE TABLE IF NOT EXISTS summer_events (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  child TEXT NOT NULL CHECK (child IN ('alex', 'etan', 'ami', 'all')),
  title TEXT NOT NULL,
  hours TEXT,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS summer_events_dates_idx ON summer_events(start_date, end_date);

ALTER TABLE summer_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access on summer_events" ON summer_events
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Seed: initial summer 2026 schedule (only if table is empty)
INSERT INTO summer_events (child, title, hours, start_date, end_date)
SELECT * FROM (VALUES
  ('alex', 'יומע', '11:00-20:00', DATE '2026-07-01', DATE '2026-07-01'),
  ('alex', 'יומע', '10:00-14:00 + 17:00-22:00', DATE '2026-07-04', DATE '2026-07-04'),
  ('alex', 'יומע', '14:00-22:00', DATE '2026-07-05', DATE '2026-07-05'),
  ('alex', 'יומע', '10:00-18:00', DATE '2026-07-06', DATE '2026-07-06'),
  ('alex', 'טיול קורס מסכם', '', DATE '2026-07-07', DATE '2026-07-10'),
  ('alex', 'יומע', '14:00-22:00', DATE '2026-07-11', DATE '2026-07-11'),
  ('alex', 'יומע', '11:00-14:00 + 19:00-2:00', DATE '2026-07-12', DATE '2026-07-12'),
  ('alex', 'יומע', '11:00-15:00 + 17:00-22:00', DATE '2026-07-14', DATE '2026-07-14'),
  ('alex', 'יומע אחרון', '10:00-15:00 + 17:00-22:00', DATE '2026-07-15', DATE '2026-07-15'),
  ('alex', 'מחנה + טיול', '', DATE '2026-07-17', DATE '2026-07-23'),
  ('alex', 'שיבוצים', 'כל היום', DATE '2026-08-30', DATE '2026-08-31'),
  ('etan', 'קייטנת גלישה', '', DATE '2026-07-05', DATE '2026-07-09'),
  ('ami', 'בית ספר חופש גדול', '08:00-16:00', DATE '2026-07-21', DATE '2026-08-01'),
  ('ami', 'קייטנת ספורט אתנה', '08:00-13:00', DATE '2026-07-22', DATE '2026-07-30'),
  ('ami', 'קייטנת מונסון', '08:00-14:00', DATE '2026-08-02', DATE '2026-08-14'),
  ('all', 'חופשה בחו"ל', '', DATE '2026-08-20', DATE '2026-08-27')
) AS seed(child, title, hours, start_date, end_date)
WHERE NOT EXISTS (SELECT 1 FROM summer_events);
