-- Consultas de leitura MySQL 8. Não são procedures: parâmetros fornecidos pela API.
-- Criar tabela TEMPORARY apenas na mesma conexão da requisição; não compartilhar
-- entre chamadas nem retornar conexão ao pool antes do DROP. Alternativa: repetir
-- o SELECT base como CTE em cada consulta. Usar snapshot consistente na requisição.
DROP TEMPORARY TABLE IF EXISTS tmp_insight_scope;
CREATE TEMPORARY TABLE tmp_insight_scope AS
SELECT * FROM AUDIT_INSIGHT_DAILY d
WHERE d.account_identifier = :account
  AND d.activity_date >= :start_date AND d.activity_date < :end_date_exclusive
  AND (:service IS NULL OR d.microservice_code = :service)
  AND (:feature IS NULL OR d.feature_code = :feature)
  AND (:application IS NULL OR d.application_identifier = :application)
  AND (:environment IS NULL OR d.environment_identifier = :environment)
  AND (:without_environment = FALSE OR d.environment_identifier IS NULL);
-- NULL em :environment significa todos. :without_environment = TRUE representa
-- "Sem ambiente"; validar que não coexistam ambiente preenchido e esse indicador.
-- Predicados OR tornam o exemplo autocontido; no repository, preferir SQL dinâmico
-- parametrizado que adicione somente os filtros presentes.

-- 1. Resumo de criações, movimentação por feature e matéria-prima dos gráficos.
SELECT microservice_code, feature_code,
    SUM(CASE WHEN event_type_code = 'CREATED' THEN event_count ELSE 0 END) AS created_count,
    SUM(CASE WHEN event_type_code = 'UPDATED' THEN event_count ELSE 0 END) AS updated_count,
    SUM(CASE WHEN event_type_code = 'DEACTIVATED' THEN event_count ELSE 0 END) AS deactivated_count,
    SUM(CASE WHEN event_type_code = 'DELETED' THEN event_count ELSE 0 END) AS deleted_count,
    SUM(CASE WHEN event_type_code = 'PUBLISHED' THEN event_count ELSE 0 END) AS published_count,
    SUM(event_count) AS event_count,
    COUNT(DISTINCT resource_identifier) AS distinct_resources
FROM tmp_insight_scope
GROUP BY microservice_code, feature_code;
-- Cards de estrutura: CREATED em APPLICATION, WORKSPACE, ENVIRONMENT.
-- Cards de feature: CREATED em PARAMETER_KEY, MENU, MENU_ITEM, TOGGLE, ROUTE, RULE.
-- Confirmar códigos no Workspace/catálogo real; nomes do mock não são contrato universal.

-- 2. Atividade; API completa dias sem linhas com zeros. Soma por semana/mês é segura.
SELECT activity_date, SUM(event_count) AS audited_events,
       SUM(CASE WHEN is_user_action THEN event_count ELSE 0 END) AS user_actions
FROM tmp_insight_scope GROUP BY activity_date ORDER BY activity_date;

-- 3. Usuários ativos e Top 10, sem contar eventos filhos.
SELECT COUNT(DISTINCT actor_identifier) AS active_users
FROM tmp_insight_scope WHERE is_user_action;
SELECT actor_identifier, SUM(event_count) AS user_actions
FROM tmp_insight_scope WHERE is_user_action
GROUP BY actor_identifier ORDER BY user_actions DESC, actor_identifier LIMIT 10;
-- Detalhamento dos eventos individuais de um usuário continua na AUDIT_EVENT.

-- 4. Distribuição e três indicadores de ações. Nenhum deles inclui PACKAGE.
SELECT event_type_code, SUM(event_count) AS action_count
FROM tmp_insight_scope
WHERE feature_code <> 'PACKAGE'
  AND event_type_code IN ('CREATED','UPDATED','DEACTIVATED','DELETED','PUBLISHED')
GROUP BY event_type_code;
SELECT COALESCE(SUM(event_count),0) AS total_actions,
       COUNT(DISTINCT microservice_code, feature_code, resource_identifier) AS resources_with_actions,
       COUNT(DISTINCT microservice_code, feature_code) AS features_with_actions
FROM tmp_insight_scope
WHERE feature_code <> 'PACKAGE'
  AND event_type_code IN ('CREATED','UPDATED','DEACTIVATED','DELETED','PUBLISHED');
-- API: percentual = count / total das cinco ações * 100; sem total, gráfico vazio.
-- Abas e select do gráfico: agrupar os mesmos dados por microservice_code e
-- feature_code; Total do serviço soma as cinco ações das suas features filtradas.
-- Features com outros eventos, mas zero das cinco ações, podem aparecer com zeros.

-- 5. Distintos não aditivos entre dias.
SELECT COUNT(DISTINCT microservice_code,feature_code,resource_identifier) AS resources_edited
FROM tmp_insight_scope WHERE event_type_code = 'UPDATED';
SELECT COUNT(DISTINCT change_identifier) AS changes_in_period
FROM tmp_insight_scope WHERE change_identifier IS NOT NULL;
SELECT microservice_code, feature_code, COUNT(DISTINCT change_identifier) AS changes
FROM tmp_insight_scope WHERE change_identifier IS NOT NULL AND feature_code <> 'PACKAGE'
GROUP BY microservice_code, feature_code;
-- Total de mudanças NÃO é soma das barras por feature.

-- 6. Pacotes criados/cancelados e recursos processados.
SELECT COALESCE(SUM(CASE WHEN event_type_code='CREATED' THEN event_count ELSE 0 END),0) AS packages_created,
       COUNT(DISTINCT CASE WHEN event_type_code='CANCELLED' THEN microservice_code END,
                      CASE WHEN event_type_code='CANCELLED' THEN feature_code END,
                      CASE WHEN event_type_code='CANCELLED' THEN resource_identifier END) AS packages_cancelled
FROM tmp_insight_scope WHERE feature_code='PACKAGE';
SELECT COUNT(DISTINCT origin_event_identifier,microservice_code,feature_code,resource_identifier) AS resources_processed
FROM tmp_insight_scope WHERE is_processed_resource;
-- CANCELLED é convenção do protótipo: oficializar catálogo/contrato antes de produção.

-- 7. Revisões publicadas no período para o simulador financeiro.
SELECT COUNT(*) AS published_revisions
FROM (
    SELECT DISTINCT microservice_code,feature_code,resource_identifier,resource_revision
    FROM tmp_insight_scope
    WHERE feature_code <> 'PACKAGE' AND resource_revision IS NOT NULL
      AND event_type_code IN ('PUBLISHED','PROMOTED')
) revisions;
-- Calculado na aplicação, com decimal, não double:
-- manual_cost = revisions * manual_minutes / 60 * hourly_cost;
-- portal_cost = revisions * portal_minutes / 60 * hourly_cost;
-- saving = manual_cost - portal_cost; reduction = saving / manual_cost * 100.
-- Não criar custo financeiro por evento, nem usar tempo entre ambientes como esforço.

DROP TEMPORARY TABLE tmp_insight_scope;
