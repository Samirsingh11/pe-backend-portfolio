-- per page stats

CREATE OR REPLACE FUNCTION update_page_stats(
    p_page_name VARCHAR,
    p_event_time TIMESTAMP,
    p_time_spent_millis BIGINT,
    p_is_bounce BOOLEAN,
    p_is_exit BOOLEAN
) RETURNS VOID AS $$
DECLARE
    v_page_id BIGINT;
    v_start_date DATE;
    v_end_date DATE;
    v_all_time_spent BIGINT[];
    v_total_visits INTEGER;
    v_total_time_spent_millis BIGINT;
    v_max_time_spent_millis BIGINT;
    v_min_time_spent_millis BIGINT;
    v_bounce_count INTEGER;
    v_exit_count INTEGER;
    v_percentiles JSONB;
    v_time_distribution JSONB := '{}'::jsonb;
    v_avg_time_spent_millis FLOAT;
    v_median_time_spent_millis FLOAT;
    v_std_dev_time_spent_millis FLOAT;
    v_sum_squares NUMERIC;

BEGIN
    -- Get or create page_id, applying a FOR UPDATE lock to prevent race conditions
    SELECT id INTO v_page_id FROM page_data WHERE page_name = p_page_name FOR UPDATE;
    IF v_page_id IS NULL THEN
        INSERT INTO page_data (page_name) VALUES (p_page_name) RETURNING id INTO v_page_id;
    END IF;

    -- Define the 2-day period
    v_start_date := DATE_TRUNC('day', p_event_time) - ((DATE_PART('day', p_event_time)::INTEGER % 2)::INTEGER || ' days')::INTERVAL;
    v_end_date := v_start_date + INTERVAL '2 days' - INTERVAL '1 second';

    -- Aggregate all historical data for this page
    WITH all_data AS (
        SELECT unnest(all_time_spent) AS time_spent
        FROM page_data_stats
        WHERE page_id = v_page_id
        UNION ALL
        SELECT p_time_spent_millis
    )
    SELECT 
        array_agg(time_spent),
        COUNT(*) AS total_visits,
        SUM(time_spent) AS total_time_spent_millis,
        MAX(time_spent) AS max_time_spent_millis,
        MIN(time_spent) AS min_time_spent_millis,
        SUM(CASE WHEN time_spent < 5000 THEN 1 ELSE 0 END) AS bounce_count,
        SUM(CASE WHEN time_spent < 10000 THEN 1 ELSE 0 END) AS exit_count,
        SUM(POWER(time_spent, 2))::NUMERIC AS sum_squares,
           jsonb_build_object(
            'p25', percentile_cont(0.25) WITHIN GROUP (ORDER BY time_spent),
            'p50', percentile_cont(0.50) WITHIN GROUP (ORDER BY time_spent),
            'p75', percentile_cont(0.75) WITHIN GROUP (ORDER BY time_spent),
            'p90', percentile_cont(0.90) WITHIN GROUP (ORDER BY time_spent),
            'p95', percentile_cont(0.95) WITHIN GROUP (ORDER BY time_spent),
            'p99', percentile_cont(0.99) WITHIN GROUP (ORDER BY time_spent)
        ) AS percentiles,

        
        -- Time distribution buckets
   jsonb_build_object(
            '0-5s', SUM(CASE WHEN time_spent < 5000 THEN 1 ELSE 0 END),
            '5-10s', SUM(CASE WHEN time_spent >= 5000 AND time_spent < 10000 THEN 1 ELSE 0 END),
            '10-15s', SUM(CASE WHEN time_spent >= 10000 AND time_spent < 15000 THEN 1 ELSE 0 END),
            '15-20s', SUM(CASE WHEN time_spent >= 15000 AND time_spent < 20000 THEN 1 ELSE 0 END),
            '20-30s', SUM(CASE WHEN time_spent >= 20000 AND time_spent < 30000 THEN 1 ELSE 0 END),
            '30-40s', SUM(CASE WHEN time_spent >= 30000 AND time_spent < 40000 THEN 1 ELSE 0 END),
            '40-50s', SUM(CASE WHEN time_spent >= 40000 AND time_spent < 50000 THEN 1 ELSE 0 END),
            '50-60s', SUM(CASE WHEN time_spent >= 50000 AND time_spent < 60000 THEN 1 ELSE 0 END),
            '1-2m', SUM(CASE WHEN time_spent >= 60000 AND time_spent < 120000 THEN 1 ELSE 0 END),
            '2-3m', SUM(CASE WHEN time_spent >= 120000 AND time_spent < 180000 THEN 1 ELSE 0 END),
            '3-4m', SUM(CASE WHEN time_spent >= 180000 AND time_spent < 240000 THEN 1 ELSE 0 END),
            '4-5m', SUM(CASE WHEN time_spent >= 240000 AND time_spent < 300000 THEN 1 ELSE 0 END),
            '5-10m', SUM(CASE WHEN time_spent >= 300000 AND time_spent < 600000 THEN 1 ELSE 0 END),
            '10-15m', SUM(CASE WHEN time_spent >= 600000 AND time_spent < 900000 THEN 1 ELSE 0 END),
            '15-20m', SUM(CASE WHEN time_spent >= 900000 AND time_spent < 1200000 THEN 1 ELSE 0 END),
            '20m+', SUM(CASE WHEN time_spent >= 1200000 THEN 1 ELSE 0 END)
        ) AS time_distribution
    INTO
        v_all_time_spent,
        v_total_visits,
        v_total_time_spent_millis,
        v_max_time_spent_millis,
        v_min_time_spent_millis,
        v_bounce_count,
        v_exit_count,
        v_sum_squares,
        v_percentiles,

        
        -- Time distribution results
        v_time_distribution
    FROM all_data;

    -- Build time distribution JSON
    v_time_distribution := jsonb_set(v_time_distribution, '{0-5s}', to_jsonb(v_time_distribution->>'0-5s'));
    v_time_distribution := jsonb_set(v_time_distribution, '{5-10s}', to_jsonb(v_time_distribution->>'5-10s'));
    v_time_distribution := jsonb_set(v_time_distribution, '{10-15s}', to_jsonb(v_time_distribution->>'10-15s'));
    v_time_distribution := jsonb_set(v_time_distribution, '{15-20s}', to_jsonb(v_time_distribution->>'15-20s'));
    v_time_distribution := jsonb_set(v_time_distribution, '{20-30s}', to_jsonb(v_time_distribution->>'20-30s'));
    v_time_distribution := jsonb_set(v_time_distribution, '{30-40s}', to_jsonb(v_time_distribution->>'30-40s'));
    v_time_distribution := jsonb_set(v_time_distribution, '{40-50s}', to_jsonb(v_time_distribution->>'40-50s'));
    v_time_distribution := jsonb_set(v_time_distribution, '{50-60s}', to_jsonb(v_time_distribution->>'50-60s'));
    v_time_distribution := jsonb_set(v_time_distribution, '{1-2m}', to_jsonb(v_time_distribution->>'1-2m'));
    v_time_distribution := jsonb_set(v_time_distribution, '{2-3m}', to_jsonb(v_time_distribution->>'2-3m'));
    v_time_distribution := jsonb_set(v_time_distribution, '{3-4m}', to_jsonb(v_time_distribution->>'3-4m'));
    v_time_distribution := jsonb_set(v_time_distribution, '{4-5m}', to_jsonb(v_time_distribution->>'4-5m'));
    v_time_distribution := jsonb_set(v_time_distribution, '{5-10m}', to_jsonb(v_time_distribution->>'5-10m'));
    v_time_distribution := jsonb_set(v_time_distribution, '{10-15m}', to_jsonb(v_time_distribution->>'10-15m'));
    v_time_distribution := jsonb_set(v_time_distribution, '{15-20m}', to_jsonb(v_time_distribution->>'15-20m'));
    v_time_distribution := jsonb_set(v_time_distribution, '{20m+}', to_jsonb(v_time_distribution->>'20m+'));

    -- Calculate other statistics
    v_avg_time_spent_millis := COALESCE(v_total_time_spent_millis::FLOAT / v_total_visits, 0);
    v_median_time_spent_millis := COALESCE((v_percentiles->>'p50')::FLOAT, 0);
      v_std_dev_time_spent_millis := CASE 
        WHEN v_total_visits > 1 THEN 
            SQRT((v_sum_squares - POWER(v_total_time_spent_millis, 2)::NUMERIC / v_total_visits) / (v_total_visits - 1))
        ELSE 0
    END;


    -- Insert or update the stats for the current 2-day period
    INSERT INTO page_data_stats (
        page_id, start_date, end_date, all_time_spent, total_visits, total_time_spent_millis, 
        avg_time_spent_millis, median_time_spent_millis, max_time_spent_millis, 
        min_time_spent_millis, std_dev_time_spent_millis, percentiles, time_distribution,
        bounce_rate, exit_rate
    ) VALUES (
        v_page_id, v_start_date, v_end_date, v_all_time_spent, v_total_visits, v_total_time_spent_millis,
        v_avg_time_spent_millis,
        v_median_time_spent_millis,
        v_max_time_spent_millis,
        v_min_time_spent_millis,
        v_std_dev_time_spent_millis,
        v_percentiles,
        v_time_distribution,
        v_bounce_count::FLOAT / NULLIF(v_total_visits, 0),
        v_exit_count::FLOAT / NULLIF(v_total_visits, 0)
    ) ON CONFLICT (page_id, start_date, end_date) DO UPDATE SET
        all_time_spent = EXCLUDED.all_time_spent,
        total_visits = EXCLUDED.total_visits,
        total_time_spent_millis = EXCLUDED.total_time_spent_millis,
        avg_time_spent_millis = EXCLUDED.avg_time_spent_millis,
        median_time_spent_millis = EXCLUDED.median_time_spent_millis,
        max_time_spent_millis = EXCLUDED.max_time_spent_millis,
        min_time_spent_millis = EXCLUDED.min_time_spent_millis,
        std_dev_time_spent_millis = EXCLUDED.std_dev_time_spent_millis,
        percentiles = EXCLUDED.percentiles,
        time_distribution = EXCLUDED.time_distribution,
        bounce_rate = EXCLUDED.bounce_rate,
        exit_rate = EXCLUDED.exit_rate;
END
$$ LANGUAGE plpgsql;















-- ! new update_page_stats
CREATE
OR
REPLACE
  FUNCTION update_page_stats(
    p_page_name VARCHAR,
    p_event_time TIMESTAMP,
    p_time_spent_millis BIGINT,
    last_page VARCHAR,
    engagement_type VARCHAR
  ) RETURNS VOID AS $$DECLARE v_page_id BIGINT;

v_last_page_id BIGINT;

v_start_date TIMESTAMP;

v_end_date TIMESTAMP;

v_last_start_date TIMESTAMP;

v_last_end_date TIMESTAMP;

curr_digest tdigest;

cummulative_digest tdigest;

v_switch_page_data JSONB;

v_cumulative_switch_page_data JSONB;

v_engagement_type_freq JSONB;

v_cumulative_engagement_type_freq JSONB;

v_page_visits INTEGER;

v_cumulative_page_visits INTEGER;

v_engagement_total_freq INTEGER;

v_cumulative_engagement_total_freq INTEGER;

BEGIN -- Convert p_time_spent_millis to DOUBLE PRECISION
p_time_spent_millis := p_time_spent_millis ::DOUBLE PRECISION;

-- Get or create page_id, applying a FOR UPDATE lock to prevent race conditions
SELECT
  id INTO v_page_id
FROM
  page_data
WHERE
  page_name = p_page_name FOR
UPDATE
;

IF v_page_id IS NULL THEN
INSERT INTO
  page_data (page_name)
VALUES
  (p_page_name) RETURNING id INTO v_page_id;

END IF;

-- Get or create last_page_id, applying a FOR UPDATE lock to prevent race conditions
SELECT
  id INTO v_last_page_id
FROM
  page_data
WHERE
  page_name = last_page
  and last_page IS NOT NULL FOR
UPDATE
;

IF v_last_page_id IS NULL
and last_page IS NOT NULL THEN
INSERT INTO
  page_data (page_name)
VALUES
  (last_page) RETURNING id INTO v_last_page_id;

END IF;

-- Define the 2-minute period
v_start_date := DATE_TRUNC('minute', p_event_time) - (
  (DATE_PART('minute', p_event_time) ::INTEGER % 2) ::INTEGER || ' minutes'
) ::INTERVAL;

v_end_date := v_start_date + INTERVAL '2 minutes' - INTERVAL '1 second';

-- Define the 4-minute period for cumulative data
v_last_start_date := DATE_TRUNC('minute', p_event_time) - (
  (DATE_PART('minute', p_event_time) ::INTEGER % 4) ::INTEGER || ' minutes'
) ::INTERVAL;

v_last_end_date := v_last_start_date + INTERVAL '4 minutes' - INTERVAL '1 second';

-- Get current data
SELECT
  percentile_data,
  cummulative_percentile_data,
  switch_page_data,
  cumulative_switch_page_data,
  engagement_type_freq,
  cumulative_engagement_type_freq,
  page_visits,
  cumulative_page_visits,
  engagement_total_freq,
  cumulative_engagement_total_freq INTO curr_digest,
  cummulative_digest,
  v_switch_page_data,
  v_cumulative_switch_page_data,
  v_engagement_type_freq,
  v_cumulative_engagement_type_freq,
  v_page_visits,
  v_cumulative_page_visits,
  v_engagement_total_freq,
  v_cumulative_engagement_total_freq
FROM
  new_page_data_stats
WHERE
  page_id = v_page_id
  AND "startDate" = v_start_date
  AND "endDate" = v_end_date;

-- If curr data not found, initialize with cumulative data
IF curr_digest IS NULL THEN
SELECT
  cummulative_percentile_data,
  cumulative_switch_page_data,
  cumulative_engagement_type_freq,
  cumulative_page_visits,
  cumulative_engagement_total_freq INTO cummulative_digest,
  v_cumulative_switch_page_data,
  v_cumulative_engagement_type_freq,
  v_cumulative_page_visits,
  v_cumulative_engagement_total_freq
FROM
  new_page_data_stats
WHERE
  page_id = v_page_id
  AND "startDate" != v_start_date
order by
  "startDate" desc
limit
  1;

END IF;

-- Initialize values if they're still NULL
v_switch_page_data := COALESCE(v_switch_page_data, '{}' ::JSONB);

v_cumulative_switch_page_data := COALESCE(v_cumulative_switch_page_data, '{}' ::JSONB);

v_engagement_type_freq := COALESCE(v_engagement_type_freq, '{}' ::JSONB);

v_cumulative_engagement_type_freq := COALESCE(v_cumulative_engagement_type_freq, '{}' ::JSONB);

v_page_visits := COALESCE(v_page_visits, 0);

v_cumulative_page_visits := COALESCE(v_cumulative_page_visits, 0);

v_engagement_total_freq := COALESCE(v_engagement_total_freq, 0);

v_cumulative_engagement_total_freq := COALESCE(v_cumulative_engagement_total_freq, 0);

-- Update tdigest data
IF p_time_spent_millis IS NOT NULL THEN curr_digest := CASE
  WHEN curr_digest IS NULL THEN tdigest(p_time_spent_millis, 100)
  ELSE tdigest_add(curr_digest, p_time_spent_millis)
END;

cummulative_digest := CASE
  WHEN cummulative_digest IS NULL THEN tdigest(p_time_spent_millis, 100)
  ELSE tdigest_add(cummulative_digest, p_time_spent_millis)
END;

END IF;

-- Update switch page data
-- handle last page insert and update
IF last_page IS NOT NULL THEN
    -- First, get the most recent cumulative data for v_last_page_id
    WITH latest_cumulative_data AS (
        SELECT
            cumulative_switch_page_data,
            cummulative_percentile_data,
            cumulative_engagement_type_freq,
            cumulative_page_visits,
            cumulative_engagement_total_freq
        FROM
            new_page_data_stats
        WHERE
            page_id = v_last_page_id
        ORDER BY
            "startDate" DESC
        LIMIT 1
    )
    INSERT INTO new_page_data_stats (
        page_id,
        "startDate",
        "endDate",
        switch_page_data,
        cumulative_switch_page_data,
        cummulative_percentile_data,
        cumulative_engagement_type_freq,
        cumulative_page_visits,
        cumulative_engagement_total_freq
    )
    SELECT
        v_last_page_id,
        v_start_date,
        v_end_date,
        jsonb_build_object(v_page_id::varchar, 1),
        jsonb_set(
            COALESCE(lcd.cumulative_switch_page_data, '{}'::jsonb),
            ARRAY[v_page_id::varchar],
            to_jsonb(
                COALESCE(
                    (lcd.cumulative_switch_page_data ->> v_page_id::varchar)::INT,
                    0
                ) + 1
            ),
            true
        ),
        COALESCE(lcd.cummulative_percentile_data, NULL),
        COALESCE(lcd.cumulative_engagement_type_freq, '{}'::jsonb),
        COALESCE(lcd.cumulative_page_visits, 0) + 1,
        COALESCE(lcd.cumulative_engagement_total_freq, 0)
    FROM (
        SELECT NULL::jsonb AS cumulative_switch_page_data,
               NULL::tdigest AS cummulative_percentile_data,
               NULL::jsonb AS cumulative_engagement_type_freq,
               NULL::bigint AS cumulative_page_visits,
               NULL::bigint AS cumulative_engagement_total_freq
    ) AS dummy
    LEFT JOIN latest_cumulative_data lcd ON true
    ON CONFLICT (page_id, "startDate", "endDate")
    DO UPDATE SET
        switch_page_data = jsonb_set(
            COALESCE(new_page_data_stats.switch_page_data, '{}'::jsonb),
            ARRAY[v_page_id::varchar],
            to_jsonb(
                COALESCE(
                    (new_page_data_stats.switch_page_data ->> v_page_id::varchar)::INT,
                    0
                ) + 1
            ),
            true
        ),
        cumulative_switch_page_data = jsonb_set(
            COALESCE(
                new_page_data_stats.cumulative_switch_page_data,
                EXCLUDED.cumulative_switch_page_data
            ),
            ARRAY[v_page_id::varchar],
            to_jsonb(
                COALESCE(
                    (new_page_data_stats.cumulative_switch_page_data ->> v_page_id::varchar)::INT,
                    0
                ) + 1
            ),
            true
        ),
        cummulative_percentile_data = COALESCE(
            new_page_data_stats.cummulative_percentile_data,
            EXCLUDED.cummulative_percentile_data
        ),
        cumulative_engagement_type_freq = COALESCE(
            new_page_data_stats.cumulative_engagement_type_freq,
            EXCLUDED.cumulative_engagement_type_freq
        ),
        cumulative_page_visits = COALESCE(
            new_page_data_stats.cumulative_page_visits,
            EXCLUDED.cumulative_page_visits
        ) + 1,
        cumulative_engagement_total_freq = COALESCE(
            new_page_data_stats.cumulative_engagement_total_freq,
            EXCLUDED.cumulative_engagement_total_freq
        );
END IF;

-- Update engagement data
IF engagement_type IS NOT NULL THEN v_engagement_type_freq := jsonb_set(
  v_engagement_type_freq,
  ARRAY [engagement_type],
  to_jsonb(
    COALESCE(
      (v_engagement_type_freq ->> engagement_type) ::INT,
      0
    ) + 1
  )
);

v_cumulative_engagement_type_freq := jsonb_set(
  v_cumulative_engagement_type_freq,
  ARRAY [engagement_type],
  to_jsonb(
    COALESCE(
      (
        v_cumulative_engagement_type_freq ->> engagement_type
      ) ::INT,
      0
    ) + 1
  )
);

v_engagement_total_freq := v_engagement_total_freq + 1;

v_cumulative_engagement_total_freq := v_cumulative_engagement_total_freq + 1;

END IF;

-- Update page visits
v_page_visits := v_page_visits + 1;

v_cumulative_page_visits := v_cumulative_page_visits + 1;

-- Insert or update the stats
INSERT INTO
  new_page_data_stats (
    page_id,
    "startDate",
    "endDate",
    percentile_data,
    cummulative_percentile_data,
    switch_page_data,
    cumulative_switch_page_data,
    engagement_type_freq,
    cumulative_engagement_type_freq,
    page_visits,
    cumulative_page_visits,
    engagement_total_freq,
    cumulative_engagement_total_freq
  )
VALUES
  (
    v_page_id,
    v_start_date,
    v_end_date,
    curr_digest,
    cummulative_digest,
    v_switch_page_data,
    v_cumulative_switch_page_data,
    v_engagement_type_freq,
    v_cumulative_engagement_type_freq,
    v_page_visits,
    v_cumulative_page_visits,
    v_engagement_total_freq,
    v_cumulative_engagement_total_freq
  ) ON CONFLICT (page_id, "startDate", "endDate")
DO
UPDATE
SET
  percentile_data = EXCLUDED.percentile_data,
  cummulative_percentile_data = EXCLUDED.cummulative_percentile_data,
  switch_page_data = EXCLUDED.switch_page_data,
  cumulative_switch_page_data = EXCLUDED.cumulative_switch_page_data,
  engagement_type_freq = EXCLUDED.engagement_type_freq,
  cumulative_engagement_type_freq = EXCLUDED.cumulative_engagement_type_freq,
  page_visits = EXCLUDED.page_visits,
  cumulative_page_visits = EXCLUDED.cumulative_page_visits,
  engagement_total_freq = EXCLUDED.engagement_total_freq,
  cumulative_engagement_total_freq = EXCLUDED.cumulative_engagement_total_freq;

END;

$$LANGUAGE plpgsql;