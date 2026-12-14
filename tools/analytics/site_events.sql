-- americanprobp.com click analytics. Supabase project: TrueGrain Visualizer User Save (zegdudqdcwxoxjeqqoqq), table public.site_events.
-- Schema is already applied (migration create_site_events_analytics). Kept here for reference and rebuilds.
-- Anon (the public site key) can INSERT only. Run reports in the Supabase SQL editor or via the service role.

-- Daily counts by event (Eastern time)
select day, event, events, sessions
from public.site_events_daily
order by day desc, event;

-- Last 14 days, one row per day, funnel style
select day,
       sum(events) filter (where event = 'pageview')           as pageviews,
       sum(events) filter (where event = 'click_samples')      as samples_clicks,
       sum(events) filter (where event = 'click_quote')        as quote_clicks,
       sum(events) filter (where event like 'form_submit%')    as form_submits
from public.site_events_daily
where day >= current_date - 14
group by day
order by day desc;

-- Homepage only: visits and CTA clicks
select (created_at at time zone 'America/New_York')::date as day,
       count(*) filter (where event = 'pageview')      as visits,
       count(*) filter (where event = 'click_samples') as samples_clicks,
       count(*) filter (where event = 'click_quote')   as quote_clicks
from public.site_events
where path in ('/', '/index.html')
group by 1
order by 1 desc;
