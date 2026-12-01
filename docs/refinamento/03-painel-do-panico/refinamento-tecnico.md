# Refinamento técnico — Painel do Pânico e Contingência

> Complementa [as regras canônicas](regras-negocio-modelo_V1.md). As escolhas marcadas como propostas precisam de validação. Não é implementação produtiva.

## 1. Limites de serviço

O serviço emergencial deve executar com dependências locais. Não fazer chamada síncrona para a API de Chaves nem para Audit Service durante acionamento ou contingência. A API de Chaves publica somente a configuração oficial por seu fluxo normal; o publicador cliente aplica a publicação no Redis do cliente. A auditoria central recebe eventos de forma assíncrona.

O requisito de cinco grupos de resiliência é conhecido. Distribuição de tabelas, chaves, Redis, filas, usuários e painéis por grupo ainda não está definida. Deve existir isolamento de falha suficiente para que uma falha de grupo não impeça uma intervenção nos demais grupos.

## 2. DynamoDB Single Table Design

Tabela proposta: `panic-panel`, com `PK` e `SK` String, sem foreign keys. Um item representa PANEL, CONFIGURATION ou OWNERSHIP. Não armazenar N configurações dentro do item PANEL.

| Entidade | PK | SK | Leitura principal |
|---|---|---|---|
| PANEL | `PANEL#<panelId>` | `METADATA` | GetItem do painel; Query da partição para painel e configurações. |
| CONFIGURATION | `PANEL#<panelId>` | `KEY#<keyId>` | Query da partição ou GetItem exato. |
| OWNERSHIP | `OWNERSHIP#<account>#<application>#<environment>#<keyId>` | `LOCK` | GetItem exato para verificar propriedade. |

IDs curtos nos exemplos são didáticos. Produção usa UUID. Os exemplos são JSON lógico, não formato AttributeValue. A fonte canônica documenta atributo, tipo, obrigatoriedade e significado.

### Índices propostos

- GSI de listagem de painel: partition key do contexto conta/aplicação/ambiente, sort key nome normalizado/data/panelId conforme ordenação desejada. O índice será eventualmente consistente. Evitar Scan.
- Histórico: tabela separada proposta. Definir índice por contexto + data descendente; adicionar GSI por `keyId` + data. Se busca por nome for obrigatória, decidir entre GSI duplicado, projeção histórica do nome ou consulta por UUID após resolução autorizada. Não presumir que um único índice atende filtros combinados arbitrários.

## 3. Escritas atômicas e condições

### Criar painel

`TransactWriteItems` deve conter Put do item METADATA, N Put de CONFIGURATION e N Put de OWNERSHIP. Cada Put deve exigir inexistência (`attribute_not_exists(PK)` para partição/chave do item) e reserva deve rejeitar ownership já existente. Consultas pontuais GetItem/BatchGet são somente diagnóstico; condição no write garante exclusividade em corrida.

Antes da transação validar escopo, autorização, duplicidade de keyId, JSON parse, schema Draft 2020-12 e tamanho dos itens. Se ownership diferente existir, buscar seu painel e apresentar nome quando autorizado. Se conflito ocorrer depois da consulta, mapear cancel reason sem assumir sucesso de leitura anterior.

### Editar painel

Fazer Query paginada somente na partição `PANEL#<id>` para obter METADATA e configurações desse painel. Não varrer todos os painéis/ownerships. Comparar a lista completa desejada:

| Chave | Ação | Escrita |
|---|---|---|
| Mantida e inalterada | Nenhuma na configuração | ownership continua como está. |
| Mantida, valor/schema mudou | Atualizar config | apenas campos alterados; validar revision e proprietário. |
| Removida | Excluir config + ownership | ownership com condição `panelId = painel atual`. |
| Adicionada e livre | Criar config + ownership | Put condicional de ambos. |
| Adicionada, outro painel possui | Rejeitar | carregar metadados do proprietário para mensagem. |
| Ownership do painel existe, config local ausente | Rejeitar como inconsistência | não tratar reserva própria como conflito, não reparar silenciosamente. |

Em todas as escritas, atualizar METADATA com `revision = :expectedRevision` e incrementar uma vez. Agrupar tudo em uma transação. A/B/C → A/B/D não muda A/B; remove C e sua reserva; adiciona D e sua reserva. Falha de revisão ou ownership cancela todas as alterações.

### Exclusão

Remover uma configuração e ownership na mesma transação. Exclusão do painel remove metadados, todas as configurações e cada ownership alvo com condição do painel esperado. Fazer Query até terminar a paginação antes de montar o conjunto completo. Preservar histórico. Não tocar itens de outro painel. Bloqueio de painel ativo é proposta pendente.

## 4. Limites e tamanho

DynamoDB limita item a 400 KB e `TransactWriteItems` a 100 ações e 4 MB totais. Criar/excluir painel com N configurações: `1 + 2N` ações, portanto no máximo 49 configurações no caso simples. Edição consome `1 + 2 * inclusão + 2 * remoção + alterações` como estimativa; cada alteração de configuração e qualquer item auxiliar aumenta a contagem. O limite real também depende dos bytes.

Não fragmentar uma operação que requer atomicidade. Antes de persistir, estimar ações e tamanho; rejeitar com erro explícito se exceder o limite conhecido. Decidir limite funcional ou protocolo de staging e commit que mantenha itens invisíveis até a confirmação. O protocolo não deve deixar ownership temporário visível como reserva de negócio.

## 5. Consulta, autorização e consistência

- `GetItem(PK, SK)` para metadados ou ownership exatos.
- `Query(PK = PANEL#id)` para item principal e configurações. Ownerships ficam noutras partições, logo não retornam nessa Query.
- Seguir `LastEvaluatedKey` para consultas paginadas. Não limitar à primeira página.
- Fazer leitura consistente quando a decisão exigir estado atual; GSI não oferece consistência forte.
- Conferir conta/aplicação/ambiente do painel contra contexto e autorização do solicitante. Não confiar em ID opaco na rota.
- Em respostas de conflito, revelar nome do proprietário somente se escopo e autorização permitirem.
- Paginar lista de painéis e histórico. Limitar page size e validar filtros.

## 6. JSON Schema e valores

Use validador compatível com Draft 2020-12. `format: uuid` e `format: email` podem atuar como anotação ou assertion conforme validador/configuração; a implementação deve definir isso. Validar os dois valores em toda criação e edição, incluindo valores escalares, objeto, array e `null` quando permitido. A ausência do campo é diferente de null.

Snapshot do schema dentro de CONFIGURATION é proposta para suportar operação sem chamada central. Incluir versão/hash e limites de tamanho. Definir origem autorizada, atualização, assinatura ou outro controle de integridade e comportamento quando a chave não fornecer schema local. Nome da chave é somente para exibição; validação, ownership e publicação usam `keyId`.

## 7. Redis e semântica de presença

Regiões lógicas propostas:

- `configuration`: valores oficiais.
- `emergency`: `panic.<panelId>.<keyId>` e `contingency.<keyId>`, com prefixos físicos/contexto ainda pendentes.

A chave física deve incluir conta, aplicação e ambiente, além de UUID. O formato e hash tags para Redis Cluster precisam garantir slots compatíveis nas operações Lua. MGET só funciona em combinações suportadas pelo cluster; caso contrário, particionar por slot ou buscar individualmente.

A função de resolução checa presença (`EXISTS` ou resultado distinto para ausência), depois escolhe contingency, panic e official. Presença de `false`, `0`, string vazia, objeto vazio ou JSON null permanece válida. Retornar tanto valor quanto origem para observabilidade e interface, respeitando política de dados sensíveis.

## 8. Escrita de cache e intervenção coletiva

### Contingência

Uma escrita individual deve validar schema local, contexto, autorização e estado visível. A resolução de `previousValue` pode mudar por concorrência entre leitura e gravação; decidir se usar CAS/revision ou aceitar que evento registre o valor efetivo observado. Nunca atualizar configuração oficial.

### Publicação oficial

Script atômico no publicador cliente: conferir revisão/sequência oficial, gravar configuration e remover somente contingency para o mesmo UUID. Não remover panic. Publicação antiga ou duplicada não pode remover contingência mais recente; o protocolo de sequência ainda não foi definido. API de Chaves não acessa esse Redis.

### Iniciar intervenção, ativar/desativar painel e encerrar

Iniciar intervenção abre o contexto operacional do painel e não escreve no Redis. Ativar painel, com intervenção aberta, grava N `activationValue` na camada panic. Desativar painel grava N `deactivationValue` na mesma camada e mantém a intervenção aberta e as sobrescritas. Encerrar intervenção remove exclusivamente as panic keys do painel e fecha a intervenção, preservando contingency/configuration. A ativação do painel e a intervenção são estados independentes; contingência individual não altera nenhum deles.

A ação coletiva N não é transação DynamoDB+Redis. Definir operação durável, idempotência por chave, retries, progresso, compensação e reconciliação. Falha parcial precisa ser observável e retomável sem duplicar resultados. Registrar separadamente eventos de início, ativação, desativação e encerramento. Persistência/representação dos dois estados no item PANEL ainda precisa de contrato.

## 8.1 Organização da interface

A entrada do MFE contém dois cards: **Painel do Pânico** e **Contingência**. O primeiro abre a grade de painéis. O segundo abre os cards **Contingência individual** e **Histórico de contingências**.

A página Painel do Pânico não apresenta totalizadores nem card de intervenções. Mantém a ação **Criar novo painel**. A grade mostra Painel, Segmento, Intervenção e quantidade de Configurações, sem exibir a revisão interna. Os filtros aparecem na ordem Segmento, Nome do painel e Intervenção. A grade mantém espaço para cerca de dez linhas e usa a rolagem da página, não uma rolagem interna. No filtro **Todas**, a coluna Selecionar mostra um traço em vez de um checkbox. No filtro **Intervenção aberta**, é possível selecionar vários painéis e encerrar as intervenções. No filtro **Intervenção não iniciada**, é possível selecionar vários painéis e abrir as intervenções. O botão da ação aparece abaixo da grade após a seleção. As colunas são Selecionar, Liga/desliga, Painel, Segmento, Intervenção, Configurações e Ações. A coluna Liga/desliga tem um switch sem texto de estado na linha. A coluna **Liga/desliga** controla o estado do painel e fica habilitada apenas durante intervenção aberta. Não há botão direto de abrir/encerrar na linha; a opção fica no menu Ações e contém **Detalhes**, **Iniciar intervenção** ou **Encerrar intervenção** conforme o status, **Editar**, **Histórico** e **Excluir**. A ação aparece em todos os filtros. A tela de detalhe tem as abas **Detalhes** e **Histórico**. A aba Detalhes mostra as configurações sem schema; a aba Histórico lista os eventos do painel. Mostrar **Iniciar intervenção** quando não iniciada ou **Encerrar intervenção** quando aberta.

A contingência individual filtra conta, aplicação e ambiente, lista as chaves encontradas no cache e permite editar uma chave por vez. Os filtros de conta, aplicação e ambiente ficam alinhados em uma área própria, com o botão **Pesquisar** destacado. A grade apresenta nome, identificador, valor atual e ação **Editar**. O formulário apresenta nome e identificador da chave como texto, valor atual em textarea desativada e somente o novo valor editável; não apresenta schema, origem ou simulação da resolução de cache. Ao salvar, grava a contingência e cria evento local. O card **Histórico de contingências** apresenta eventos em uma timeline vertical, com filtros por conta, aplicação, ambiente e período de 10, 30, 60, 90 ou 180 dias.

A estratégia de produção para listar todas as chaves de um contexto no Redis continua pendente. Definir um índice ou mecanismo de consulta autorizado antes de implementar a leitura; não usar `SCAN` sem avaliação de volume, latência e impacto. Durante a intervenção, manter o controle liga/desliga e **Encerrar intervenção** como ações distintas.

## 9. Histórico e entrega de eventos

A tabela de histórico é proposta e não modela uma entidade ativa de contingência. Access patterns obrigatórios: buscar por conta/aplicação/ambiente, keyId ou nome, intervalo temporal, tipo de evento, autor; paginação e ordenação. Na interface, o histórico de contingências é uma timeline vertical no padrão Eventos de Chaves. Os filtros são conta, aplicação, ambiente e período de 10, 30, 60, 90 ou 180 dias. Cada evento deve mostrar data/hora, autor, aplicação, ambiente, nome e identificador da chave e valores anterior e novo, com redaction conforme política de dados. `keyId` é identidade. Nome deve ser gravado como snapshot de leitura e pode ficar desatualizado após renomeação.

Chave candidata: `PK=CTX#account#application#environment`, `SK=TIME#<UTC ISO>#EVENT#<eventId>`. GSI candidato: `PK=KEY#keyId`, `SK=TIME#...`; outro para nome só se busca for requisito frequente. GSI é eventualmente consistente. Definir retenção, filtros, índices, custo e limites antes de produção.

Criar um evento lógico com `eventId`, `eventType`, escopo, keyId, keyName, actor, occurredAt, correlação e valores autorizados. O evento pode alimentar histórico e auditoria central; não gerar eventos divergentes para cada destino sem semântica explícita. Gravar histórico e outbox local no mesmo limite transacional quando possível, enviar assíncrono, deduplicar no consumidor e marcar confirmação. Redis, DynamoDB e fila não têm transação compartilhada. Se a gravação Redis ocorreu e Dynamo/outbox falhou, reconciliar com requestId e estado de operação.

Evento ilustrativo `CONTINGENCY_PUBLISHED`:

```json
{"eventId":"evt-001","eventType":"CONTINGENCY_PUBLISHED","accountId":"ACC01","applicationId":"APP01","environmentId":"DEV01","keyId":"101","keyName":"payment.limit","previousValue":"100","newValue":"200","username":"user01","occurredAt":"2026-11-30T23:00:00Z"}
```

Valores podem ser sensíveis. Definir redaction, criptografia, autorização de consulta, retenção e log seguro. Não gravar payload inteiro de configuração em log operacional.

## 10. Idempotência, erros e recuperação

| Condição | Resultado esperado |
|---|---|
| Ownership de outro painel | conflito com painel proprietário, sem escrita parcial. |
| Revisão esperada diverge | conflito de edição; carregar estado atual explicitamente. |
| Ownership próprio sem configuração | erro de integridade; interromper transação e alertar operação. |
| JSON malformado | rejeitar antes de gravar. |
| Schema inválido | indicar caminho/campo e regra violada, sem consultar API central. |
| Limite de transação/item | rejeitar sem dividir silenciosamente. |
| Repetição com mesmo requestId | devolver resultado idempotente, sem duplicar histórico nem ação. |
| Fila indisponível | manter evento local pendente e retentar. |
| Redis indisponível | não declarar publicação concluída; preservar operação para retry/reconciliação. |
| Falha parcial em N chaves | registrar estado por chave, retomar com idempotência; não declarar sucesso total. |
| Perda de cache | reconstrução oficial segue publicador; não restaurar contingency/panic automaticamente sem política aprovada. |

Os nomes de erros, status HTTP, timeout, backoff, circuit breaker, DLQ e limites de retry ficam pendentes até definição dos contratos.

## 11. Segurança e observabilidade

- Autorizar por conta, aplicação, ambiente e ação. Revalidar no servidor, não apenas na interface.
- Exigir confirmação explícita ao iniciar a intervenção, ativar/desativar o painel e encerrar; registrar actor e correlationId.
- Tratar valores/schema como potencialmente sensíveis. Aplicar mascaramento antes de log e limitar leitura de histórico.
- Medir sucesso/falha/latência por operação, painel e grupo sem expor valores em labels.
- Alertar ownership órfão, revision conflict, falha de outbox, publicação parcial, fila acumulada e divergência de cache.
- Definir limites, SLO, retenção, trilha de acesso, criptografia e gestão de segredos antes de produção.

## 12. Pendências de validação

1. Persistência dos estados independentes da intervenção e da ativação do painel; política de edição durante intervenção ativa.
2. Fonte e versionamento local de schema; suporte de formatos e `format-assertion`.
3. GSI de painel e índices de histórico segundo tráfego esperado.
4. Limite N e estratégia para operações acima do limite de TransactWriteItems.
5. Namespaces, slots, MGET e scripts Redis físicos.
6. Sequenciamento da publicação oficial e proteção contra mensagem antiga.
7. Idempotência de APIs/eventos e contrato de correlação.
8. Entrega durável, reconciliação entre Redis, DynamoDB e fila.
9. HA, persistência, replicação e recuperação Redis.
10. Distribuição dos cinco grupos de resiliência.
11. Política de dados sensíveis, retenção e autorização do histórico.
12. Semântica de progresso e falha parcial no acionamento coletivo.
