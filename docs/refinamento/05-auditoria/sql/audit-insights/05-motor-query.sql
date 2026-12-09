-- Motor: coorte de solicitações INICIADAS no período, com resultado conhecido
-- na última consolidação, mesmo que esse resultado tenha ocorrido depois do período.
-- Filtrar por feature/ambiente seleciona raízes que correspondem diretamente OU
-- tenham filhos correspondentes. A origem pode ser de PACKAGE e o filtro de MENU.
WITH scoped_roots AS (
    SELECT x.* FROM AUDIT_INSIGHT_EXECUTION x
    WHERE x.account_identifier = :account
      AND x.requested_at >= :start_utc AND x.requested_at < :end_utc
      AND (
          ((:service IS NULL OR x.microservice_code=:service)
           AND (:feature IS NULL OR x.feature_code=:feature)
           AND (:application IS NULL OR x.application_identifier=:application)
           AND (:environment IS NULL OR x.environment_identifier=:environment)
           AND (:without_environment=FALSE OR x.environment_identifier IS NULL))
          OR EXISTS (
              SELECT 1 FROM AUDIT_INSIGHT_DAILY d
              WHERE d.account_identifier=x.account_identifier
                AND d.origin_event_identifier=x.origin_event_identifier
                AND (:service IS NULL OR d.microservice_code=:service)
                AND (:feature IS NULL OR d.feature_code=:feature)
                AND (:application IS NULL OR d.application_identifier=:application)
                AND (:environment IS NULL OR d.environment_identifier=:environment)
                AND (:without_environment=FALSE OR d.environment_identifier IS NULL)
          )
      )
), ended AS (
    SELECT scoped_roots.*,
           ROW_NUMBER() OVER (
               PARTITION BY microservice_code,feature_code,resource_identifier
               ORDER BY completed_at DESC, origin_event_identifier DESC
           ) AS package_position
    FROM scoped_roots WHERE outcome IN ('SUCCESS','FAILURE','TIMEOUT')
), package_results AS (
    SELECT * FROM ended WHERE feature_code='PACKAGE' AND package_position=1
)
SELECT COUNT(*) AS packages_executed,
       COALESCE(SUM(outcome='SUCCESS'),0) AS packages_success,
       COALESCE(SUM(outcome IN ('FAILURE','TIMEOUT')),0) AS packages_failed,
       100.0 * SUM(outcome='SUCCESS') / NULLIF(COUNT(*),0) AS success_rate,
       (SELECT AVG(execution_duration_ms) FROM ended) AS average_execution_ms,
       (SELECT COUNT(execution_duration_ms) FROM ended) AS measured_executions,
       (SELECT AVG(request_to_outcome_ms) FROM ended) AS average_request_to_outcome_ms
FROM package_results;
-- Média acima segue o protótipo: todas as execuções encerradas da coorte; os cards
-- de resultado consolidam o último desfecho encerrado por pacote. Se a métrica virar
-- "média dos pacotes", usar package_results também no AVG e declarar a mudança.
-- CONFLICT e NO_OUTCOME não entram como falha/sucesso nem no denominador da taxa.
-- Um pacote com erro e posterior sucesso pode produzir resultado diferente quando
-- o período muda; é o último desfecho encerrado DENTRO da coorte selecionada.
-- execution_duration_ms hoje NULL: API deve devolver indisponível, não zero.
