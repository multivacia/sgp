-- Datas civis previstas da esteira. Migração aditiva e idempotente.
-- O texto original permanece intacto; durante a transição, escritas legadas sincronizam
-- as duas colunas na mesma transação. Não executar em ambiente compartilhado sem autorização.
ALTER TABLE conveyors
  ADD COLUMN IF NOT EXISTS planned_start_date DATE,
  ADD COLUMN IF NOT EXISTS planned_end_date DATE;

CREATE OR REPLACE FUNCTION sgp_conveyor_civil_date(raw_value text)
RETURNS date
LANGUAGE plpgsql IMMUTABLE STRICT AS $$
DECLARE
  parts text[];
BEGIN
  -- Não converte hora/fuso e não admite datas relativas nem datas inexistentes.
  parts := regexp_match(trim(raw_value),
    '^([0-9]{4})-([0-9]{2})-([0-9]{2})(T[0-9]{2}:[0-9]{2}(:[0-9]{2}([.][0-9]+)?)?(Z|[+-][0-9]{2}:[0-9]{2})?)?$');
  IF parts IS NOT NULL THEN
    RETURN make_date(parts[1]::int, parts[2]::int, parts[3]::int);
  END IF;
  parts := regexp_match(trim(raw_value), '^([0-9]{1,2})/([0-9]{1,2})/([0-9]{4})$');
  IF parts IS NOT NULL THEN
    RETURN make_date(parts[3]::int, parts[2]::int, parts[1]::int);
  END IF;
  RETURN NULL;
EXCEPTION WHEN data_exception THEN
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION sgp_conveyor_planned_dates(raw_value text)
RETURNS TABLE (start_date date, end_date date)
LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  start_parts text[];
  end_parts text[];
BEGIN
  start_parts := regexp_match(raw_value, 'In[ií]cio previsto:[[:space:]]*([^·•|]+)', 'i');
  end_parts := regexp_match(raw_value, 'Fim previsto:[[:space:]]*([^·•|]+)', 'i');
  IF raw_value ~* 'In[ií]cio previsto:|Fim previsto:' THEN
    start_date := sgp_conveyor_civil_date(start_parts[1]);
    end_date := sgp_conveyor_civil_date(end_parts[1]);
  ELSE
    -- Prazo legado simples representa apenas a data de conclusão.
    start_date := NULL;
    end_date := sgp_conveyor_civil_date(raw_value);
  END IF;
  RETURN NEXT;
END;
$$;

CREATE OR REPLACE FUNCTION sgp_sync_conveyor_planned_dates()
RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  SELECT p.start_date, p.end_date
    INTO NEW.planned_start_date, NEW.planned_end_date
    FROM sgp_conveyor_planned_dates(NEW.estimated_deadline) p;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_conveyors_sync_planned_dates ON conveyors;

WITH parsed AS (
  SELECT c.id, p.start_date, p.end_date
    FROM conveyors c
    CROSS JOIN LATERAL sgp_conveyor_planned_dates(c.estimated_deadline) p
)
UPDATE conveyors c
   SET planned_start_date = parsed.start_date,
       planned_end_date = parsed.end_date
  FROM parsed
 WHERE c.id = parsed.id
   AND (c.planned_start_date IS DISTINCT FROM parsed.start_date
     OR c.planned_end_date IS DISTINCT FROM parsed.end_date);

-- Compatibilidade com as versões atuais do backend e rollback de aplicação.
-- Enquanto o contrato de escrita for textual, não permitir deriva entre as colunas.
CREATE TRIGGER trg_conveyors_sync_planned_dates
BEFORE INSERT OR UPDATE OF estimated_deadline, planned_start_date, planned_end_date ON conveyors
FOR EACH ROW EXECUTE FUNCTION sgp_sync_conveyor_planned_dates();

COMMENT ON COLUMN conveyors.planned_start_date IS 'Início previsto (data civil). Sincronizado com estimated_deadline durante a transição.';
COMMENT ON COLUMN conveyors.planned_end_date IS 'Fim previsto (data civil). Sincronizado com estimated_deadline durante a transição.';
-- Índices não são criados nesta etapa; avaliar com EXPLAIN conforme volume e consultas.
