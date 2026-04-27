-- Convert every timestamp column to timestamptz so the JS Date round-trip
-- through Drizzle / postgres-js stops drifting by the client's tz offset.
--
-- Existing values were stored as `timestamp without time zone` in a UTC
-- database (Supabase default), so reinterpreting them with
-- `AT TIME ZONE 'UTC'` produces the correct timestamptz.
--
-- Idempotent: each ALTER is gated on the column still being plain
-- `timestamp without time zone`. Re-runs become no-ops.

DO $$
DECLARE
  cols CONSTANT text[][] := ARRAY[
    ARRAY['users',          'created_at'],
    ARRAY['users',          'last_seen_at'],
    ARRAY['sessions',       'created_at'],
    ARRAY['sessions',       'expires_at'],
    ARRAY['installations',  'created_at'],
    ARRAY['installations',  'uninstalled_at'],
    ARRAY['repos',          'connected_at'],
    ARRAY['repos',          'disconnected_at'],
    ARRAY['jobs',           'started_at'],
    ARRAY['jobs',           'completed_at']
  ];
  pair text[];
  cur_type text;
BEGIN
  FOREACH pair SLICE 1 IN ARRAY cols LOOP
    SELECT data_type INTO cur_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = pair[1]
      AND column_name = pair[2];

    IF cur_type = 'timestamp without time zone' THEN
      EXECUTE format(
        'ALTER TABLE %I ALTER COLUMN %I TYPE timestamptz USING %I AT TIME ZONE ''UTC''',
        pair[1], pair[2], pair[2]
      );
    END IF;
  END LOOP;
END $$;
