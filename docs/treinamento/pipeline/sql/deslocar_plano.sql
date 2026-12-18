-- Desloca o último plano publicado para a semana corrente (uso local, gravação).
BEGIN;
WITH alvo AS (
  SELECT id, (date_trunc('week', current_date)::date - week_start_date) AS d
  FROM operational_work_plans
  WHERE status='PUBLISHED' AND deleted_at IS NULL
  ORDER BY week_start_date DESC LIMIT 1
), p AS (
  UPDATE operational_work_plans w SET week_start_date = week_start_date + a.d, week_end_date = week_end_date + a.d
  FROM alvo a WHERE w.id = a.id RETURNING w.id, a.d
)
UPDATE operational_work_plan_items i SET planned_date = planned_date + p.d FROM p WHERE i.work_plan_id = p.id;
COMMIT;
