-- Retorna uma projeção por raiz da conta. Para incremental, acrescentar filtro pelas
-- raízes afetadas; NÃO restringir terminais ao período do dashboard ou ao dia da raiz.
WITH roots AS (
    SELECT r.*, t.settings
    FROM AUDIT_EVENT r
    JOIN AUDIT_EVENT_TYPE t ON t.code = r.event_type_code
    WHERE r.account_identifier = :account
      AND r.origin_event_identifier IS NULL
      AND JSON_UNQUOTE(JSON_EXTRACT(t.settings, '$.grouping')) = 'true'
), candidates AS (
    SELECT r.identifier AS root_identifier, e.identifier, e.occurred_at, e.id,
           JSON_UNQUOTE(JSON_EXTRACT(t.settings, '$.outcome')) AS outcome
    FROM roots r
    JOIN AUDIT_EVENT e ON e.account_identifier = r.account_identifier
                     AND e.origin_event_identifier = r.identifier
                     AND e.microservice_code = r.microservice_code
                     AND e.feature_code = r.feature_code
                     AND e.resource_identifier = r.resource_identifier
    JOIN AUDIT_EVENT_TYPE t ON t.code = e.event_type_code
    WHERE JSON_CONTAINS(JSON_EXTRACT(r.settings, '$.eventTerminal'),
                        JSON_QUOTE(e.event_type_code))
      AND JSON_UNQUOTE(JSON_EXTRACT(t.settings, '$.outcome')) IN ('SUCCESS','FAILURE','TIMEOUT')
), stats AS (
    SELECT root_identifier,
           SUM(outcome IN ('SUCCESS','FAILURE')) AS real_count,
           MAX(outcome = 'TIMEOUT') AS had_timeout
    FROM candidates GROUP BY root_identifier
), ranked AS (
    SELECT candidates.*,
           ROW_NUMBER() OVER (PARTITION BY root_identifier
               ORDER BY (outcome = 'TIMEOUT'), occurred_at, id) AS position
    FROM candidates
)
SELECT r.account_identifier, r.identifier AS origin_event_identifier,
       r.application_identifier, r.environment_identifier,
       r.microservice_code, r.feature_code, r.resource_identifier,
       r.event_type_code AS request_type_code, r.occurred_at AS requested_at,
       CAST(NULL AS DATETIME) AS started_at,
       CASE WHEN COALESCE(s.real_count,0) <= 1 THEN c.identifier END AS terminal_event_identifier,
       CASE WHEN COALESCE(s.real_count,0) <= 1 THEN c.occurred_at END AS completed_at,
       CASE WHEN s.real_count > 1 THEN 'CONFLICT'
            WHEN c.identifier IS NULL THEN 'NO_OUTCOME' ELSE c.outcome END AS outcome,
       COALESCE(s.had_timeout,0) AS had_timeout,
       COALESCE(s.real_count,0) AS real_terminal_count,
       CASE WHEN COALESCE(s.real_count,0) <= 1 AND c.occurred_at >= r.occurred_at
            THEN TIMESTAMPDIFF(MICROSECOND,r.occurred_at,c.occurred_at) DIV 1000
       END AS request_to_outcome_ms,
       CAST(NULL AS SIGNED) AS execution_duration_ms,
       UTC_TIMESTAMP(6) AS processed_at
FROM roots r
LEFT JOIN stats s ON s.root_identifier = r.identifier
LEFT JOIN ranked c ON c.root_identifier = r.identifier AND c.position = 1;
-- Repository faz UPSERT de todas as colunas na AUDIT_INSIGHT_EXECUTION,
-- chave (account_identifier, origin_event_identifier), em transação.
-- Quando uma raiz deixa de ser grouping por alteração do catálogo, remover a projeção
-- obsoleta durante reconstrução completa; UPSERT sozinho não remove linhas aposentadas.
