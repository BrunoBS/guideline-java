-- Parâmetros nomeados são do repository/JDBC, não variáveis nativas do cliente mysql.
-- :day, :account, :start_utc, :end_utc, :catalog_hash.
-- Início/fim calculados na aplicação para o dia civil em America/Sao_Paulo.
-- Transação gerenciada pelo serviço. Adquirir a partição DIRTY_DAY FOR UPDATE antes.
-- Só executar o DELETE/INSERT depois de validar timezone, catálogo e fonte disponível.
DELETE FROM AUDIT_INSIGHT_DAILY
WHERE activity_date = :day AND account_identifier = :account;

INSERT INTO AUDIT_INSIGHT_DAILY (
    activity_date, account_identifier, grain_key,
    application_identifier, environment_identifier, microservice_code, feature_code,
    resource_identifier, resource_revision, actor_identifier, change_identifier,
    origin_event_identifier, event_type_code, outcome, is_user_action,
    is_processed_resource, event_count, first_occurred_at, last_occurred_at, processed_at
)
WITH enriched AS (
    SELECT e.*,
        COALESCE(JSON_UNQUOTE(JSON_EXTRACT(t.settings, '$.outcome')), 'NONE') AS event_outcome,
        COALESCE(NULLIF(TRIM(e.change_identifier), ''),
                 NULLIF(TRIM(r.change_identifier), '')) AS resolved_change,
        (e.origin_event_identifier IS NULL
         AND NULLIF(TRIM(e.actor_identifier), '') IS NOT NULL
         AND e.actor_identifier <> 'AUDIT_RECONCILER'
         AND COALESCE(JSON_UNQUOTE(JSON_EXTRACT(t.settings, '$.outcome')), 'NONE') = 'NONE') AS user_action,
        (r.identifier IS NOT NULL
         AND JSON_UNQUOTE(JSON_EXTRACT(rt.settings, '$.grouping')) = 'true'
         AND NOT (e.microservice_code = r.microservice_code
                  AND e.feature_code = r.feature_code
                  AND e.resource_identifier = r.resource_identifier)
         AND JSON_UNQUOTE(JSON_EXTRACT(t.settings, '$.outcome')) IN ('SUCCESS', 'FAILURE')) AS processed_resource
    FROM AUDIT_EVENT e
    JOIN AUDIT_EVENT_TYPE t ON t.code = e.event_type_code
    LEFT JOIN AUDIT_EVENT r ON r.account_identifier = e.account_identifier
                          AND r.identifier = e.origin_event_identifier
    LEFT JOIN AUDIT_EVENT_TYPE rt ON rt.code = r.event_type_code
    WHERE e.account_identifier = :account
      AND e.occurred_at >= :start_utc AND e.occurred_at < :end_utc
), keyed AS (
    SELECT enriched.*,
        UNHEX(SHA2(CAST(JSON_ARRAY(
            application_identifier, environment_identifier, microservice_code,
            feature_code, resource_identifier, resource_revision, actor_identifier,
            resolved_change, origin_event_identifier, event_type_code,
            event_outcome, user_action, COALESCE(processed_resource, 0)
        ) AS CHAR CHARACTER SET utf8mb4), 256)) AS grain
    FROM enriched
)
SELECT :day, account_identifier, grain,
       application_identifier, environment_identifier, microservice_code, feature_code,
       resource_identifier, resource_revision, actor_identifier, resolved_change,
       origin_event_identifier, event_type_code, event_outcome, user_action,
       COALESCE(processed_resource, 0), COUNT(*), MIN(occurred_at), MAX(occurred_at), UTC_TIMESTAMP(6)
FROM keyed
GROUP BY account_identifier, grain, application_identifier, environment_identifier,
         microservice_code, feature_code, resource_identifier, resource_revision,
         actor_identifier, resolved_change, origin_event_identifier, event_type_code,
         event_outcome, user_action, COALESCE(processed_resource, 0);

INSERT INTO AUDIT_INSIGHT_PARTITION (
    activity_date, account_identifier, processed_at, source_event_count, catalog_hash
)
SELECT :day, :account, UTC_TIMESTAMP(6), COALESCE(SUM(event_count), 0), :catalog_hash
FROM AUDIT_INSIGHT_DAILY
WHERE activity_date = :day AND account_identifier = :account
ON DUPLICATE KEY UPDATE processed_at = VALUES(processed_at),
    source_event_count = VALUES(source_event_count), catalog_hash = VALUES(catalog_hash);
-- DELETE da marca DIRTY_DAY e COMMIT somente depois de toda a partição bem-sucedida.
-- Rollback conserva versão anterior e marca pendente. VALUES() é compatível com MySQL 8,
-- porém depreciado em releases recentes: ajustar à versão homologada na implementação.
