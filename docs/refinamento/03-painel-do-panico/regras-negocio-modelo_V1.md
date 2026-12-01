# Painel do Pânico e Contingência — Regras de Negócio e Modelo V1

> **Estado:** proposta de refinamento para validação. As seções identificam regras consolidadas neste escopo, propostas técnicas e decisões pendentes. Não implementar produção com base em proposta ainda não aprovada.

## 1. Objetivo e limites

O Painel do Pânico permite agrupar configurações de várias chaves relacionadas a uma jornada e aplicar um conjunto conhecido de valores em uma intervenção emergencial. A Contingência Individual permite publicar uma substituição para uma única chave, fora de um painel.

São funcionalidades distintas. O Painel opera sobre N chaves e mantém definição, revisão, ownership e histórico local. A Contingência altera uma chave disponível no cache do cliente e não cria uma entidade ativa persistente em DynamoDB.

Este refinamento cobre comportamento, modelo lógico e fluxos técnicos. Não implementa serviços produtivos nem define contrato final de API.

## 2. Vocabulário

| Termo | Significado |
|---|---|
| Configuração oficial | Valor publicado pela API de Chaves e aplicado no Redis do cliente pelo publicador cliente. |
| Panic | Sobrescrita de emergência gravada quando o painel é ativado ou desativado durante uma intervenção. |
| Contingência | Sobrescrita de emergência individual para uma chave. |
| Valor efetivo | Primeiro valor presente na ordem contingência, panic, oficial. Presença é diferente de truthiness. |
| Ownership | Reserva persistente que impede a mesma chave de pertencer a mais de um painel no mesmo escopo. Não é lock temporário. |
| Iniciar intervenção | Abrir a intervenção do painel. Não altera valores no cache emergencial. |
| Ativar painel | Publicar `activationValue` para cada chave do painel na camada panic. Requer intervenção aberta. |
| Desativar painel | Publicar `deactivationValue` para cada chave do painel na camada panic. Mantém a intervenção aberta. |
| Encerrar intervenção | Fechar a intervenção e remover apenas as sobrescritas panic pertencentes ao próprio painel. |

## 3. Regras consolidadas no refinamento

### 3.1 Escopo e arquitetura

1. Toda operação é delimitada por `accountId`, `applicationId` e `environmentId`.
2. A identidade de uma chave é seu UUID estável (`keyId`). O nome é informativo e pode mudar no sistema proprietário.
3. A API de Chaves é proprietária da configuração oficial. Ela não lê nem escreve diretamente o Redis do cliente.
4. O publicador cliente recebe publicações oficiais e atualiza a região lógica `configuration` no Redis do cliente.
5. O serviço emergencial não pode depender de chamadas síncronas à API de Chaves ou ao Audit Service para atuar.
6. Existem cinco grupos de resiliência. A distribuição física dos recursos e dos painéis entre esses grupos ainda precisa ser definida.
7. DynamoDB mantém definições de painel, reservas de ownership e histórico local. Redis mantém os valores usados na resolução efetiva.

### 3.2 Painel e configurações

1. Um painel agrupa uma ou mais configurações de chave para uma jornada.
2. O painel possui nome, descrição, identificador, revisão e estado da intervenção. O estado de ativação do painel é independente do estado da intervenção.
3. Cada configuração referencia uma chave por UUID e guarda seu nome como informação de leitura.
4. Para cada configuração, `activationValue` e `deactivationValue` são valores JSON tipados e válidos para o schema associado. Eles não se limitam a booleanos.
5. O contrato de validação é JSON Schema Draft 2020-12. O escopo inclui números, booleanos, textos, objetos, arrays, UUID, e-mail e outros formatos suportados pelo validador escolhido.
6. Durante uma emergência, a validação não chama a API central. A origem e o versionamento local do schema ainda precisam de decisão.
7. Ausência de valor é diferente de JSON `null`, `false` ou `0`. Não usar truthiness para decidir se uma camada de Redis existe.

### 3.3 Exclusividade da chave

1. Uma chave pode pertencer a no máximo um painel por conta, aplicação e ambiente.
2. A exclusividade persiste independentemente dos estados da intervenção e do painel. Desativar o painel não libera ownership.
3. O conflito de criação ou edição identifica o nome do painel proprietário, quando a leitura de metadados estiver disponível.
4. Ao editar, ownership do próprio painel não é conflito. Uma configuração local ausente com ownership próprio é inconsistência de dados e deve interromper a gravação com erro explícito.
5. Ao remover uma configuração, excluir sua configuração e seu ownership na mesma transação, com condição de que o painel atual ainda seja proprietário.

### 3.4 Intervenção, ativação do painel e resolução de cache

1. Iniciar a intervenção abre o contexto operacional do painel. Essa ação, por si só, não altera valores no Redis.
2. Com a intervenção aberta, o operador pode ativar ou desativar o painel. Essa ação é independente da contingência individual.
3. Ativar o painel publica `activationValue` para cada chave na região lógica panic.
4. Desativar o painel publica `deactivationValue` para cada chave na mesma região panic. A intervenção continua aberta e as sobrescritas permanecem.
5. Encerrar a intervenção fecha o contexto e remove somente as sobrescritas panic criadas por aquele painel, mesmo que o painel esteja ativado ou desativado.
6. O painel só remove as próprias sobrescritas. Uma publicação oficial nunca remove uma sobrescrita panic.
7. O encerramento preserva configuração oficial e contingência individual.
8. A resolução de cache usa a ordem de presença: contingência > panic > configuração oficial. Ausência em todas as regiões resulta em cache miss.

### 3.5 Contingência individual

1. Usuário informa conta, aplicação e ambiente. O serviço lista as chaves disponíveis no cache cliente para esse escopo. A forma de enumerar esse conjunto no Redis ainda precisa de definição técnica; não assumir `SCAN` como estratégia de produção.
2. A interface exibe os resultados em uma grade com nome da chave, identificador, valor atual no cache e ação **Editar**. A lista representa chaves encontradas no cache, não um catálogo persistido de chaves.
3. Ao editar uma chave, exibir nome, identificador e valor atual. O usuário informa o novo valor em um campo de texto e confirma **Salvar e publicar**. Nesta experiência, o valor de contingência é texto; não exibir schema, origem ou valor efetivo.
4. A publicação grava a camada contingency daquela chave. Não altera o armazenamento oficial nem a API de Chaves.
5. Não existe entidade persistente de contingência ativa no DynamoDB e não há TTL automático neste refinamento.
6. Ao salvar uma contingência, registrar um evento de histórico local e encaminhar auditoria central de forma assíncrona. O evento deve aparecer na timeline **Histórico de contingências**.
7. Quando o publicador cliente aplica uma publicação oficial válida da mesma chave, atualizar o valor oficial e remover apenas a contingency daquela chave de forma atômica. Preservar panic.
8. Se panic estiver presente, ele continua prevalecendo sobre o novo valor oficial.
9. A remoção de contingency não afeta outras chaves.
10. A API de Chaves não consulta Redis. O usuário encontra a intervenção no histórico e decide se deve republicar a configuração oficial.
11. É necessário evitar que uma publicação oficial antiga ou repetida remova uma intervenção mais recente. O protocolo de ordenação ainda está pendente.


### Organização da interface

1. A entrada do MFE apresenta dois cards: **Painel do Pânico** e **Contingência**. Cada card abre sua área.
2. A página **Painel do Pânico** não exibe totalizadores nem card de intervenções. Mantém **Criar novo painel** e a grade de painéis, com a quantidade de configurações por painel e sem exibir a revisão interna.
3. A grade permite seleção múltipla. No filtro **Todas**, a coluna de seleção mostra um traço no lugar dos checkboxes. No filtro **Intervenção aberta**, o operador seleciona painéis abertos e usa **Encerrar intervenção**, exibido abaixo da grade. No filtro **Intervenção não iniciada**, seleciona painéis disponíveis e usa **Abrir intervenção**.
4. A linha não apresenta botão direto para abrir ou encerrar intervenção. Na tela de detalhe, apresentar as abas **Detalhes** e **Histórico**. A aba Detalhes mostra as configurações sem schema; a aba Histórico lista os eventos do painel. Na tela de detalhe e no menu Ações da linha, mostrar **Iniciar intervenção** quando o painel não tem intervenção ativa; quando a intervenção está ativa, mostrar **Encerrar intervenção**. O menu da linha mantém essa ação em qualquer filtro. A coluna **Liga/desliga** controla o estado do painel e fica habilitada apenas durante intervenção aberta. O menu de três pontos contém **Detalhes**, **Iniciar intervenção** ou **Encerrar intervenção** conforme o status, **Editar**, **Histórico** e **Excluir**. A ação de intervenção aparece em qualquer filtro. Edição e exclusão permanecem bloqueadas no protótipo enquanto a intervenção estiver aberta.
5. A seção **Contingência** apresenta os cards **Contingência individual** e **Histórico de contingências**. A operação individual filtra conta, aplicação e ambiente e lista as chaves disponíveis no cache. A ação **Editar** abre formulário com nome e identificador em texto, valor atual em textarea desativada e somente o novo valor editável.
6. **Histórico de contingências** apresenta os eventos de publicação em uma timeline vertical, com filtros por conta, aplicação, ambiente e período de 10, 30, 60, 90 ou 180 dias.
7. Com uma intervenção aberta, a tela de execução apresenta um único controle liga/desliga e a ação **Encerrar intervenção** separadamente.

### 3.6 Histórico e auditoria

1. O histórico local reside em DynamoDB e não representa estado corrente de contingência.
2. Tabela separada para histórico é uma proposta técnica.
3. Consultas necessárias: conta, aplicação, ambiente, UUID ou nome da chave, intervalo de tempo, paginação e ordenação.
4. Um evento lógico pode alimentar o histórico local e a auditoria central. Não duplicar eventos independentes sem justificar a semântica.
5. O contrato de eventos de criação, edição, exclusão, início de intervenção, ativação/desativação do painel e encerramento precisa de decisão. Contingência publicada tem o evento ilustrativo abaixo.
6. Eventos e valores podem conter dados sensíveis. Autorização, mascaramento, retenção e acesso precisam ser definidos.
7. Redis, DynamoDB e fila não compartilham uma transação. Não prometer atomicidade entre eles. É necessário definir entrega durável, idempotência, reconciliação e tratamento de falhas parciais.
8. Não restaurar contingência automaticamente após perda de cache sem decisão explícita.

Exemplo lógico de evento `CONTINGENCY_PUBLISHED`:

```json
{
  "eventId": "evt-001",
  "eventType": "CONTINGENCY_PUBLISHED",
  "accountId": "ACC01",
  "applicationId": "APP01",
  "environmentId": "DEV01",
  "keyId": "101",
  "keyName": "payment.limit",
  "previousValue": "100",
  "newValue": "200",
  "username": "user01",
  "occurredAt": "2026-11-30T23:00:00Z"
}
```

## 4. Propostas e pendências de produto

| Tema | Proposta para validação | Decisão necessária |
|---|---|---|
| Estados independentes | Manter estado de intervenção separado do estado de ativação do painel. | Definir persistência e nomes de atributos/estados no contrato técnico. A sequência funcional é iniciar intervenção, ativar/desativar painel e encerrar intervenção. |
| Edição durante intervenção | Bloquear edição/exclusão do painel enquanto houver sobrescritas panic até encerramento. | Aprovar ou definir política de edição concorrente. |
| Schema de chave | Armazenar snapshot de schema na configuração para validação offline. | Definir origem confiável, versão, formatos e política quando schema ausente ou desatualizado. |
| Tabela de histórico | Manter uma tabela dedicada com índices por access pattern. | Confirmar volume, retenção, ordenação e consultas necessárias. |
| Tamanho máximo do painel | Limitar N para caber em uma transação atômica. | Definir limite funcional ou protocolo de staging/commit. |
| Redis | Regiões lógicas `configuration` e `emergency`, com prefixos `panic.UUID` e `contingency.UUID`. | Definir nomes físicos, namespace, slots, HA, persistência e reconciliação. |
| Cinco grupos | Separação lógica por grupos de resiliência. | Definir distribuição física, isolamento de falhas e operação entre regiões/grupos. |
| Idempotência | Identificador da requisição e versão de publicação/evento. | Definir campos, retenção e comportamento de repetição. |

## 5. Modelo lógico da tabela `panic-panel`

A tabela usa Single Table Design. `PK` e `SK` são strings. Há três tipos de item e não há foreign keys. Os exemplos são JSON lógico, não formato DynamoDB AttributeValue. IDs curtos servem apenas para ilustração; produção usa UUID.

### 5.1 Atributos de PANEL

| Atributo | Tipo | Obrigatório | Significado |
|---|---|---:|---|
| `PK` | String | Sim | `PANEL#<panelId>`; agrupa os itens do painel. |
| `SK` | String | Sim | `METADATA`; identifica os metadados. |
| `entityType` | String | Sim | Constante `PANEL`. |
| `panelId` | String UUID | Sim | Identidade estável do painel. |
| `accountId` | String UUID | Sim | Conta do escopo. |
| `applicationId` | String UUID | Sim | Aplicação do escopo. |
| `environmentId` | String UUID | Sim | Ambiente do escopo. |
| `name` | String | Sim | Nome apresentado ao usuário. Política de unicidade precisa ser definida. |
| `description` | String | Sim | Finalidade do painel; pode ser vazia. |
| `interventionStatus` | String | Proposta | Estado da intervenção: aberta ou encerrada. Nome e representação finais pendentes. |
| `panelStatus` | String | Proposta | Estado de ativação do painel: ativado ou desativado. Nome e representação finais pendentes. |
| `revision` | Number inteiro | Sim | Controle otimista de concorrência; inicia em 1. |
| `createdAt` | String ISO-8601 UTC | Sim | Criação em UTC. |
| `createdBy` | String | Sim | Usuário que criou. |
| `updatedAt` | String ISO-8601 UTC | Sim | Última alteração em UTC. |
| `updatedBy` | String | Sim | Usuário que fez a última alteração. |

```json
{
  "PK": "PANEL#001",
  "SK": "METADATA",
  "entityType": "PANEL",
  "panelId": "001",
  "accountId": "ACC01",
  "applicationId": "APP01",
  "environmentId": "DEV01",
  "name": "Pagamentos",
  "description": "Controle emergencial",
  "interventionStatus": "CLOSED",
  "panelStatus": "INACTIVE",
  "revision": 1,
  "createdAt": "2026-11-30T23:00:00Z",
  "createdBy": "user01",
  "updatedAt": "2026-11-30T23:00:00Z",
  "updatedBy": "user01"
}
```

### 5.2 Atributos de CONFIGURATION

| Atributo | Tipo | Obrigatório | Significado |
|---|---|---:|---|
| `PK` | String | Sim | `PANEL#<panelId>`; mesma partição do painel. |
| `SK` | String | Sim | `KEY#<keyId>`; chaveia a configuração por UUID. |
| `entityType` | String | Sim | Constante `CONFIGURATION`. |
| `keyId` | String UUID | Sim | Identidade estável da chave. |
| `keyName` | String | Sim | Nome para leitura; não é identidade nem chave de exclusividade. |
| `schema` | Map JSON | Proposta | Snapshot versionado do JSON Schema Draft 2020-12 para validação offline. |
| `schemaVersion` | String | Proposta | Identifica versão/digest do snapshot, se aprovado. |
| `activationValue` | JSON nativo | Sim | Valor de ativação: String, Number, Boolean, Map, List ou Null permitido pelo schema. |
| `deactivationValue` | JSON nativo | Sim | Valor de desativação com as mesmas regras de tipo. |

```json
{
  "PK": "PANEL#001",
  "SK": "KEY#101",
  "entityType": "CONFIGURATION",
  "keyId": "101",
  "keyName": "payment.enabled",
  "schema": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "type": "boolean"
  },
  "schemaVersion": "sha256:example",
  "activationValue": true,
  "deactivationValue": false
}
```

Valores complexos mantêm seus tipos JSON. Um schema pode permitir objetos, arrays, números, strings com formatos, booleanos ou null. A ausência de atributo não deve ser convertida em JSON `null`, `false` ou `0`.

```json
{
  "schema": {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "type": "object",
    "properties": {
      "retry": {
        "type": "object",
        "properties": {
          "maxAttempts": { "type": "integer", "minimum": 1 },
          "delaySeconds": { "type": "number", "minimum": 0 }
        },
        "required": ["maxAttempts", "delaySeconds"],
        "additionalProperties": false
      },
      "recipients": {
        "type": "array",
        "items": { "type": "string", "format": "email" }
      },
      "correlationId": { "type": "string", "format": "uuid" }
    },
    "required": ["retry", "recipients", "correlationId"],
    "additionalProperties": false
  },
  "activationValue": {
    "retry": { "maxAttempts": 5, "delaySeconds": 1.5 },
    "recipients": ["ops@example.com"],
    "correlationId": "f81d4fae-7dec-11d0-a765-00a0c91e6bf6"
  },
  "deactivationValue": {
    "retry": { "maxAttempts": 1, "delaySeconds": 0 },
    "recipients": [],
    "correlationId": "f81d4fae-7dec-11d0-a765-00a0c91e6bf6"
  }
}
```

O exemplo acima ilustra formas de valor. Ele só é válido se os schemas e as regras de domínio permitirem esses limites. Draft 2020-12 suporta vocabulário e formatos que dependem do validador e da configuração de `format-assertion`; escolher e configurar o validador é pendência técnica.

### 5.3 Atributos de OWNERSHIP

| Atributo | Tipo | Obrigatório | Significado |
|---|---|---:|---|
| `PK` | String | Sim | `OWNERSHIP#<accountId>#<applicationId>#<environmentId>#<keyId>`; reserva por escopo e chave. |
| `SK` | String | Sim | Constante `LOCK`. |
| `entityType` | String | Sim | Constante `OWNERSHIP`. |
| `panelId` | String UUID | Sim | Painel proprietário. |
| `keyId` | String UUID | Sim | Identidade da chave reservada. |
| `createdAt` | String ISO-8601 UTC | Sim | Data da vinculação. |

Ownership é uma reserva persistente, não um lock de duração limitada. Não definir TTL.

## 6. Exemplos Single Table

Dois painéis compartilham a tabela. Painel 001 tem duas configurações; painel 002 tem uma. A terceira chave tem ownership independente.

| PK | SK | entityType | Conteúdo resumido |
|---|---|---|---|
| `PANEL#001` | `METADATA` | PANEL | Metadados de Pagamentos. |
| `PANEL#001` | `KEY#101` | CONFIGURATION | `payment.enabled`, valores booleanos. |
| `PANEL#001` | `KEY#102` | CONFIGURATION | `payment.limit`, valores numéricos. |
| `PANEL#002` | `METADATA` | PANEL | Metadados de Login. |
| `PANEL#002` | `KEY#203` | CONFIGURATION | `login.mode`, valores string/objeto. |
| `OWNERSHIP#ACC01#APP01#DEV01#101` | `LOCK` | OWNERSHIP | Painel 001 possui chave 101. |
| `OWNERSHIP#ACC01#APP01#DEV01#102` | `LOCK` | OWNERSHIP | Painel 001 possui chave 102. |
| `OWNERSHIP#ACC01#APP01#DEV01#203` | `LOCK` | OWNERSHIP | Painel 002 possui chave 203. |

Não embutir N configurações dentro do item PANEL. Não usar Scan nas operações descritas.

## 7. Regras de escrita e concorrência

### 7.1 Criar painel

1. Validar autorização, conta, aplicação, ambiente, lista não vazia, UUIDs distintos, schemas e os dois valores de cada configuração.
2. Consultar ownership para cada chave por GetItem com PK/SK exatas. BatchGetItem pode reduzir chamadas, com tratamento de não processados.
3. Se outra painel possuir uma chave, carregar seus metadados e retornar conflito com o nome do proprietário. Uma leitura prévia oferece erro amigável, não garante exclusividade.
4. Montar uma única `TransactWriteItems` com criação do painel, N configurações e N ownerships. Usar condição `attribute_not_exists(PK)` na criação dos itens para impedir corrida. Usar condição de inexistência na reserva.
5. Falha em qualquer condição cancela toda a transação. Não deixar painel parcial nem reserva órfã.

Para N configurações, a transação simples exige `1 + 2N` ações. O limite geral do DynamoDB é 100 ações e 4 MB por `TransactWriteItems`; cada item tem limite de 400 KB. O teto aritmético sem outras ações é 49 configurações. O tamanho dos dados e itens adicionais pode reduzir esse valor.

### 7.2 Consultar painel e listar painéis

- Consultar painel: `Query` com `PK = PANEL#<id>`. Retorna METADATA e CONFIGURATION, não OWNERSHIP. Seguir `LastEvaluatedKey` até sua ausência.
- Metadados isolados: `GetItem(PK, SK=METADATA)`.
- Validar escopo e autorização após obter metadados. Não confiar apenas em `panelId`.
- Listagem por conta/aplicação/ambiente deve usar GSI proposto e chave de ordenação estável. GSI oferece consistência eventual. Não usar Scan.

### 7.3 Editar painel e configurações

Ler metadados e todas as configurações do painel editado. A requisição contém a lista completa desejada. Comparar a lista recebida somente com o estado persistido desse painel.

Para A,B,C → A,B,D:

- A e B continuam: manter ownership. Atualizar configuração somente se algum valor/schema/metadado de chave mudou.
- C foi removida: excluir `KEY#C` e o ownership de C, com condição `panelId = painel atual`.
- D foi incluída: consultar seu ownership pontual. Se não existir, criar configuração e ownership com condição de inexistência. Se outro painel possuir, rejeitar e informar seu nome.
- Se D já tiver ownership deste painel, mas não tiver configuração local, retornar inconsistência explícita e não “corrigir” silenciosamente.
- Atualizar metadados e incrementar `revision` com condição `revision = revisionEsperada`.
- Executar todas as escritas e exclusões em uma só transação. Em conflito de revisão, condição ou ownership, cancelar tudo.

Não consultar todos os painéis ou todos os ownerships. Para uma chave removida e uma adicionada, são no mínimo 5 ações: update do painel, delete config C, delete ownership C, put config D e put ownership D; alterações adicionais aumentam o total. Se o limite transacional for excedido, falhar com resposta clara; não dividir a operação silenciosamente.

### 7.4 Excluir configuração

Excluir configuração e ownership juntos na mesma transação. Condicionar o item OWNERSHIP ao `panelId` atual e condicionar metadados/revisão do painel. Se outro painel for proprietário, não tocar no ownership e retornar conflito/inconsistência.

### 7.5 Excluir painel

1. Ler metadados e todas as configurações do painel alvo, seguindo paginação.
2. Validar escopo, autorização, revisão e proposta de segurança para painel com intervenção ativa.
3. Excluir metadados, configurações do alvo e ownerships correspondentes em uma única transação, cada exclusão de ownership condicionada ao proprietário esperado.
4. Manter histórico. Nunca excluir itens pertencentes a outro painel.
5. Se as ações superarem limite, cancelar e retornar resultado claro. Protocolo de staging/commit segue pendente.

### 7.6 Idempotência e erros

Definir `requestId` ou chave de idempotência antes da implementação. Repetir a mesma requisição não pode criar dupla reserva nem duplicar ação operacional. Distinguir autorização negada, contexto inválido, schema inválido, ownership conflitante, revisão obsoleta, inconsistência de dados, limite excedido, indisponibilidade de dependência e falha de publicação. Registrar identificador de correlação sem registrar valores sensíveis no log. O contrato HTTP/evento ainda está pendente.

## 8. Redis e resolução de cache

Há duas regiões lógicas:

- `configuration`: valor oficial aplicado pelo publicador cliente.
- `emergency`: sobrescritas `panic.<panelId>.<keyId>` e `contingency.<keyId>` (prefixos lógicos propostos).

Cada chave é isolada por conta, aplicação e ambiente. Os nomes físicos e o layout de slot Redis Cluster ainda precisam de decisão. MGET só é aplicável quando as chaves são compatíveis com a instância e com a regra de slot do cluster; caso contrário, buscar por slot/agrupamento seguro.

| configuration | panic | contingency | Valor efetivo |
|---|---|---|---|
| ausente | ausente | ausente | cache miss |
| presente | ausente | ausente | oficial |
| `100` | `200` | ausente | `200` · panic |
| `100` | `200` | `300` | `300` · contingency |
| `false` | ausente | ausente | `false` · oficial presente |
| `0` | `0` | ausente | `0` · panic presente |
| qualquer JSON | presente | ausente | panic, inclusive `false`, `0` ou `null` |

A implementação deve representar presença separadamente do conteúdo. JSON `null` presente é um valor; chave ausente não é valor nulo.

## 9. Publicação oficial e contingência

Ao processar publicação oficial válida para uma chave, publicador cliente deve:

1. validar contexto, identidade, revisão/ordenação e conteúdo da publicação;
2. gravar novo valor na região configuration;
3. remover contingency somente para a mesma chave;
4. preservar todas as sobrescritas panic;
5. executar os passos 2 e 3 atomicamente, por Lua/script ou operação equivalente compatível com o Redis usado;
6. evitar que uma publicação antiga ou repetida apague uma contingência mais recente. O protocolo de ordenação é pendente.

API de Chaves não consulta o Redis. Usuário vê no histórico que houve intervenção individual e decide republicar. Falha da operação atômica mantém estado anterior; reconciliação após indisponibilidade do Redis deve ser definida.

## 10. Iniciar intervenção, ativar/desativar painel e encerrar

O fluxo mantém dois estados independentes: intervenção aberta/encerrada e painel ativado/desativado. Iniciar a intervenção não altera valores no cache emergencial.

- **Iniciar intervenção:** abre o contexto operacional do painel e registra o início. Não grava valores no Redis.
- **Ativar painel:** com a intervenção aberta, grava `activationValue` de cada configuração como sobrescrita panic.
- **Desativar painel:** com a intervenção aberta, grava `deactivationValue` de cada configuração na mesma camada. A intervenção continua aberta e as sobrescritas permanecem.
- **Encerrar intervenção:** remove apenas as sobrescritas panic do painel e fecha a intervenção, mesmo se o painel estiver ativado ou desativado. Mantém configuração oficial e contingência individual.

A contingência individual é independente e não altera os estados do painel. A ação coletiva em Redis pode falhar parcialmente, pois não compartilha transação com DynamoDB. Definir protocolo durável, idempotência, progresso, retries e resultado por chave. Não afirmar atomicidade coletiva sem mecanismo demonstrado. Persistência/nome dos dois estados e comportamento durante publicação parcial permanecem pendentes. Impedir edição e exclusão durante intervenção ativa é proposta de segurança, não regra aprovada.

## 11. Histórico local e auditoria central

Uma tabela separada para eventos é proposta. Ela deve ser modelada por access patterns, sem Scan. Um exemplo inicial de chave é `PK=CTX#<account>#<application>#<environment>` e `SK=TIME#<UTC>#EVENT#<eventId>`, mas consulta por UUID ou nome pode precisar de GSIs distintos. Índices secundários têm consistência eventual. Registrar `keyId` e manter `keyName` como dimensão de busca/visualização, com cuidado para renomeação.

Paginar via `LastEvaluatedKey`, limitar intervalo e tamanho da página e ordenar por data. Eventos precisam incluir autor, origem, horário UTC, correlação, tipo, UUID, valores anterior/novo conforme autorização. Definir criptografia, retenção, mascaramento e política de leitura para dados sensíveis.

Um evento lógico deve sustentar histórico e publicação assíncrona. Para não perder auditoria entre DynamoDB e fila, usar outbox durável no mesmo limite transacional do histórico ou outro padrão equivalente aprovado. Consumidores idempotentes deduplicam por `eventId`. Reconciliador reenvia eventos pendentes e marca confirmação; não dizer que Redis, DynamoDB e fila são uma transação distribuída.

## 12. Resiliência, falha e recuperação

- O caminho de emergência funciona sem dependência síncrona da API de Chaves ou do Audit Service.
- Filas/auditoria central podem atrasar; manter evento local e tentar entrega novamente.
- Redis e DynamoDB podem falhar de modo independente. Registrar estados de operação e permitir reconciliação sem refazer ações já aplicadas.
- Definir HA, replicação, persistência Redis, backup e recuperação. Se o cache for perdido, não recriar sobrescritas de contingência sem aprovação do usuário.
- Definir como os cinco grupos de resiliência dividem painel, ownership, cache, filas e histórico. Evitar falha comum entre grupos quando o objetivo for isolamento.
- Não retornar sucesso coletivo se apenas parte das chaves tiver sido publicada. A UI/contrato deve expor progresso e resultado parcial se o mecanismo aprovado permitir isso.

## 13. Decisões técnicas pendentes

1. Vocabulário de estados e transições finais; nomes de ativar, desativar e encerrar.
2. Regra de nome exclusivo de painel no contexto.
3. Bloqueio de edição/exclusão durante intervenção ativa.
4. Origem local, assinatura, snapshot e evolução de schema Draft 2020-12; suporte a formatos e `format-assertion`.
5. Limite funcional de configurações ou protocolo de staging/commit para operações acima de 100 ações/4 MB.
6. Estratégia de GSI e access patterns exatos para painel e histórico.
7. Prefixos físicos, slots Redis Cluster, payloads, atomicidade e política de ausência/null.
8. Ordenação de publicações oficiais e prevenção de remoção de contingency por publicação antiga.
9. HA/persistência Redis e comportamento após perda de cache.
10. Contrato de eventos, outbox, correlação, idempotência, retenção, mascaramento e autorização.
11. Orquestração e recuperação de falha parcial nas ações coletivas em Redis.
12. Distribuição dos cinco grupos de resiliência.
13. Política para schemas ausentes, obsoletos ou incompatíveis com valores existentes.
14. SLOs, observabilidade, limites de carga e comportamento quando uma dependência local estiver indisponível.
