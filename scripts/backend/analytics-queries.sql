-- AutoSelect Pro: consultas canónicas de producto.
-- Ejecutar contra Neon. Ajustar la zona horaria si el reporte no es es-AR.

-- 1) Uso diario y contexto. Comparar copy_success, no el contador local de la extensión.
select
  (created_at at time zone 'America/Argentina/Buenos_Aires')::date as day,
  coalesce(metadata->>'extension_version', 'unknown') as extension_version,
  coalesce(metadata->>'context', 'unknown') as context,
  count(*) filter (where event_type = 'copy_success') as successful_copies,
  count(distinct install_id) filter (where event_type = 'copy_success') as active_installs,
  count(*) filter (where event_type = 'copy_failed') as failed_copies
from license_events
where created_at >= current_date - interval '30 days'
  and lower(install_id) not like 'codex_qa%'
group by 1, 2, 3
order by 1 desc, 2, 3;

-- 2) Embudo por instalación: instalación -> primer uso -> paywall -> checkout -> compra -> activación.
with eligible as (
  select *
  from license_events
  where lower(install_id) not like 'codex_qa%'
), installs as (
  select distinct install_id from eligible where event_type in ('install', 'first_run')
), first_use as (
  select distinct install_id from eligible where event_type = 'first_copy'
), paywall as (
  select distinct install_id from eligible where event_type = 'paywall_shown'
), checkout as (
  select distinct install_id from eligible where event_type in ('checkout_opened', 'checkout_created')
), purchases as (
  select distinct install_id from eligible where event_type = 'purchase_succeeded'
), activations as (
  select distinct install_id from eligible where event_type = 'activation_succeeded'
)
select
  (select count(*) from installs) as installs,
  (select count(*) from first_use) as first_use,
  (select count(*) from paywall) as paywall_exposed,
  (select count(*) from checkout) as checkout_started,
  (select count(*) from purchases) as purchases,
  (select count(*) from activations) as activations;

-- 3) Motivos de bloqueo, errores de copia y errores PDF.
select
  event_type,
  coalesce(metadata->>'reason', 'unspecified') as reason,
  coalesce(metadata->>'context', 'unknown') as context,
  count(*) as events,
  count(distinct install_id) as installs
from license_events
where created_at >= current_date - interval '30 days'
  and event_type in (
    'feature_attempted', 'copy_failed', 'pdf_load_failed',
    'pdf_render_failed', 'quota_limit_reached', 'checkout_failed',
    'activation_failed', 'trial_start_failed'
  )
  and lower(install_id) not like 'codex_qa%'
group by 1, 2, 3
order by events desc;

-- 4) Retención D1/D7 desde la primera copia aceptada por el backend.
with first_use as (
  select install_id, min(created_at) as first_at
  from license_events
  where event_type = 'first_copy'
    and lower(install_id) not like 'codex_qa%'
  group by install_id
), cohorts as (
  select
    install_id,
    first_at,
    exists (
      select 1 from license_events e
      where e.install_id = first_use.install_id
        and e.event_type in ('copy_success', 'page_view')
        and e.created_at >= first_use.first_at + interval '1 day'
        and e.created_at < first_use.first_at + interval '2 days'
    ) as retained_d1,
    exists (
      select 1 from license_events e
      where e.install_id = first_use.install_id
        and e.event_type in ('copy_success', 'page_view')
        and e.created_at >= first_use.first_at + interval '7 days'
        and e.created_at < first_use.first_at + interval '8 days'
    ) as retained_d7
  from first_use
)
select
  first_at::date as cohort_day,
  count(*) as cohort_installs,
  count(*) filter (where retained_d1) as retained_d1,
  count(*) filter (where retained_d7) as retained_d7
from cohorts
group by 1
order by 1 desc;

-- 5) Adopción de funciones PDF Pro.
select
  coalesce(metadata->>'feature', 'unknown') as feature,
  coalesce(metadata->>'value', 'unknown') as value,
  count(*) as events,
  count(distinct install_id) as installs
from license_events
where event_type = 'feature_used'
  and created_at >= current_date - interval '30 days'
  and lower(install_id) not like 'codex_qa%'
group by 1, 2
order by events desc;
