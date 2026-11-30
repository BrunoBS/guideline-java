# Painel do Pânico — V1
Proposta para revisão. Não representa implementação.
## Regras
- Escopo: conta, aplicação e ambiente. Uma chave UUID pertence a no máximo um painel no contexto.
- Cada painel agrupa N chaves com valores JSON de ativação e desativação, validados pelo schema da chave (Draft 2020-12, incluindo UUID e email quando aplicável).
- Ativar publica os valores de ativação; desativar publica os de desativação. Encerrar remove somente as sobrescritas panic do próprio painel. Não confundir desativação com encerramento.
- Contingência individual prevalece sobre panic, que prevalece sobre configuração oficial. Presença, não truthiness, determina prioridade.
- Contingência não modifica a API de Chaves nem possui entidade ativa no DynamoDB. Não expira automaticamente. Publicação oficial válida da mesma chave encerra a contingência, preservando panic.
- Serviço emergencial independente de chamadas síncronas à API de Chaves e auditoria central; cinco grupos de resiliência.
- Histórico local DynamoDB e encaminhamento assíncrono à auditoria central.
## Modelo físico
Tabela panic-panel, PK e SK String. Três tipos de item. Exemplos JSON lógicos (não formato AttributeValue):
### PANEL
```json
{"PK":"PANEL#001","SK":"METADATA","entityType":"PANEL","panelId":"001","accountId":"ACC01","applicationId":"APP01","environmentId":"DEV01","name":"Pagamentos","description":"Controle emergencial","status":"INACTIVE","revision":1,"createdAt":"2026-11-30T23:00:00Z","createdBy":"user01","updatedAt":"2026-11-30T23:00:00Z","updatedBy":"user01"}
```
PK agrupa o painel; SK identifica metadados; entityType discrimina o item; panelId é UUID em produção; IDs delimitam escopo; name e description identificam finalidade; status representa estado operacional (contrato pendente); revision controla concorrência; datas UTC e usuários registram criação/alteração.
### CONFIGURATION
```json
{"PK":"PANEL#001","SK":"KEY#101","entityType":"CONFIGURATION","keyId":"101","keyName":"payment.enabled","schema":{"type":"boolean"},"activationValue":true,"deactivationValue":false}
```
keyId é UUID estável; keyName é referência de exibição; schema é snapshot proposto do contrato; valores são JSON nativo (boolean, number, string, map, list ou null quando permitido).
### OWNERSHIP
```json
{"PK":"OWNERSHIP#ACC01#APP01#DEV01#101","SK":"LOCK","entityType":"OWNERSHIP","panelId":"001","keyId":"101","createdAt":"2026-11-30T23:00:00Z"}
```
PK reserva a chave no contexto; SK constante; panelId identifica proprietário; createdAt registra vinculação. Não é lock temporário e não possui TTL.
## Fluxos
Criar: validar escopo/schema e duplicidades, consultar ownerships pontuais para mensagem amigável, gravar metadados + configurações + reservas condicionais atomicamente.
Consultar: Query PK PANEL#id, paginar até LastEvaluatedKey ausente; não retorna ownership. Validar escopo do painel.
Editar: ler todas as configurações do painel e comparar com lista completa recebida. Mantidas: atualizar somente valores alterados. Novas: criar configuração e reserva se inexistente. Removidas: excluir configuração e reserva condicionada ao proprietário. Atualizar revisão com condição de revisão esperada. Exemplo A,B,C -> A,B,D: remover C e reservar D na mesma transação. Conflito: recuperar metadados do proprietário e informar nome. Se falhar, nada é alterado.
Excluir: proposta de exigir encerramento da intervenção antes de remover metadados, configurações e reservas condicionadas ao proprietário.
## Auditoria
Evento CONTINGENCY_PUBLISHED: eventId, eventType, accountId, applicationId, environmentId, keyId, keyName, previousValue, newValue, username, occurredAt. Histórico local consultável por contexto, UUID/nome e período. Auditar também operações do painel e encerramentos; contratos a definir.
