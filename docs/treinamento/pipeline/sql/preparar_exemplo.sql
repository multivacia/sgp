-- Escolhe a atividade pendente do João com menos predecessoras abertas e conclui essas predecessoras (uso local, gravação).
CREATE TEMP TABLE _lin AS
SELECT s.conveyor_id, s.id step_id, s.name, s.operational_status,
       row_number() OVER (PARTITION BY s.conveyor_id ORDER BY o.order_index, o.id, a.order_index, a.id, s.order_index, s.id) pos
FROM conveyor_nodes o
JOIN conveyor_nodes a ON a.parent_id=o.id AND a.node_type='AREA' AND a.is_active
JOIN conveyor_nodes s ON s.parent_id=a.id AND s.node_type='STEP' AND s.is_active
WHERE o.node_type='OPTION' AND o.parent_id IS NULL AND o.is_active AND o.deleted_at IS NULL AND s.deleted_at IS NULL AND a.deleted_at IS NULL;

CREATE TEMP TABLE _alvo AS
SELECT l.conveyor_id, l.step_id, l.name, l.pos, i.planned_minutes,
       (SELECT count(*) FROM _lin b WHERE b.conveyor_id=l.conveyor_id AND b.pos<l.pos AND coalesce(b.operational_status,'PENDING') NOT IN ('COMPLETED','ABORTED')) abertas
FROM operational_work_plan_items i
JOIN operational_work_plans p ON p.id=i.work_plan_id AND p.status='PUBLISHED' AND p.week_start_date=date_trunc('week',current_date)::date
JOIN collaborators c ON c.id=i.assigned_collaborator_id AND c.full_name='João'
JOIN conveyors cv ON cv.id=i.conveyor_id AND cv.operational_status IN ('A_INICIAR','EM_ANDAMENTO')
JOIN _lin l ON l.step_id=i.activity_node_id
JOIN conveyor_nodes n2 ON n2.id=l.step_id
WHERE coalesce(l.operational_status,'PENDING') NOT IN ('COMPLETED','ABORTED') AND i.status<>'CANCELLED' AND i.deleted_at IS NULL
  AND least(coalesce(i.planned_minutes,0), coalesce(n2.planned_minutes, i.planned_minutes, 0))
      - coalesce((SELECT sum(t.minutes) FROM conveyor_time_entries t WHERE t.conveyor_node_id=l.step_id AND t.deleted_at IS NULL),0) >= 45
ORDER BY abertas, l.pos LIMIT 1;

SELECT a.name AS alvo, cv.name AS os, a.abertas, a.planned_minutes FROM _alvo a JOIN conveyors cv ON cv.id=a.conveyor_id;

UPDATE conveyor_nodes n SET operational_status='COMPLETED', operational_completed_at=now()
FROM _alvo a, _lin b
WHERE b.conveyor_id=a.conveyor_id AND b.pos<a.pos AND n.id=b.step_id
  AND coalesce(n.operational_status,'PENDING') NOT IN ('COMPLETED','ABORTED');

-- Garante um exemplo de "Atenção à sequência" (cena 11): reabre a primeira etapa concluída do João,
-- na mesma OS, que venha depois da próxima atividade dele. Ela fica com predecessora aberta.
WITH prox AS (
  SELECT l.pos, l.conveyor_id FROM operational_work_plan_items i
  JOIN operational_work_plans p ON p.id=i.work_plan_id AND p.status='PUBLISHED' AND p.week_start_date=date_trunc('week',current_date)::date
  JOIN collaborators c ON c.id=i.assigned_collaborator_id AND c.full_name='João'
  JOIN _alvo a ON a.conveyor_id=i.conveyor_id
  JOIN _lin l ON l.step_id=i.activity_node_id AND l.pos>a.pos AND l.operational_status NOT IN ('COMPLETED','ABORTED')
  WHERE i.status<>'CANCELLED' AND i.deleted_at IS NULL
  ORDER BY l.pos LIMIT 1
), etapa AS (
  SELECT b.step_id FROM _lin b
  JOIN prox ON b.conveyor_id=prox.conveyor_id AND b.pos>prox.pos
  JOIN operational_work_plan_items i ON i.activity_node_id=b.step_id AND i.status<>'CANCELLED' AND i.deleted_at IS NULL
  JOIN operational_work_plans p ON p.id=i.work_plan_id AND p.status='PUBLISHED' AND p.week_start_date=date_trunc('week',current_date)::date
  JOIN collaborators c ON c.id=i.assigned_collaborator_id AND c.full_name='João'
  WHERE b.operational_status='COMPLETED'
  ORDER BY b.pos LIMIT 1
)
UPDATE conveyor_nodes n SET operational_status='PENDING', operational_completed_at=NULL
FROM etapa e WHERE n.id=e.step_id RETURNING n.name AS etapa_reaberta;

-- "Primeiro apontamento da vida": remove o histórico de apontamentos do João (cópia local).
DELETE FROM conveyor_time_entries WHERE collaborator_id=(SELECT id FROM collaborators WHERE full_name='João');
DELETE FROM operational_extra_time_entries WHERE collaborator_id=(SELECT id FROM collaborators WHERE full_name='João');
