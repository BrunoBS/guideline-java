# Feature Toggles — Regras de negócio e modelo

> **Versão V1 — proposta em revisão.**
>
> Esta versão registra as decisões discutidas até agora. Ela não define contratos de API nem implementação produtiva.

## 1. Objetivo

Toggles mantém um cadastro único por aplicação e uma configuração por ambiente. Cada Toggle pertence a um Segment da feature Segmentação e pode ser associado a várias Category desse mesmo Segment. Cada Toggle também referencia um Tipo de Configuração compartilhado, mantido pela Foundation, para indicar se é de negócio ou técnica. Cada ambiente pode ter estado, conteúdo, tipo de conteúdo e regras externas próprios.

## 2. Modelo conceitual

```text
FOUNDATION (catálogo compartilhado)
  └── TIPO_CONFIGURACAO (técnica ou negócio)
        └── referência de Toggle

SEGMENT (Segmentação, externo)
  ├── CATEGORY (Segmentação, externa)
  │     └── TOGGLE_CATEGORY (associação local)
  └── TOGGLE
        ├── referência ao Segment
        ├── referência ao Tipo de Configuração da Foundation
        ├── zero ou várias TOGGLE_CATEGORY
        └── TOGGLE_VALUE (um por ambiente)
              ├── estado e conteúdos
              ├── tipo de conteúdo
              └── TOGGLE_VALUE_RULE (regras externas do ambiente)
```

A relação Segment–Category é mantida pela feature Segmentação. Toda Category associada a um Toggle deve pertencer ao Segment referenciado pelo próprio Toggle. Os identificadores desses domínios são externos; não são chaves estrangeiras locais. O Tipo de Configuração também é um catálogo compartilhado, mas pertence à Foundation e é distinto da Category ligada ao Segmento.

## 3. Entidades

### 3.1 Toggle

Representa a identidade lógica do toggle, sem dados que variam por ambiente.

Campos conceituais: `id` interno; `identifier` UUID estável entre ambientes; `application_identifier` e `workspace_identifier` fornecidos por APIs externas; `segment_identifier` externo; referência a `configuration_type_identifier` do catálogo compartilhado da Foundation; nome; descrição de até 512 caracteres; dados de criação, alteração e exclusão lógica.

Cada Toggle referencia um Segment e um Tipo de Configuração. O modelo não copia o cadastro do Segment nem o catálogo da Foundation para a feature Toggles.

### 3.2 ToggleCategory

Associa Toggle a Category do catálogo externo da Segmentação.

Campos conceituais: `toggle_id` (FK local), `category_identifier` (identificador externo) e data de criação, se necessária.

Restrições propostas:

- Chave única composta por `(toggle_id, category_identifier)`.
- Um Toggle pode ter zero ou várias associações.
- Todas as categorias associadas ao mesmo Toggle devem pertencer ao Segment referenciado pelo Toggle.
- A validação usa dados/API da Segmentação. Não existe chave estrangeira física entre serviços.
- Toggles não armazena cópia do nome ou do código da Category. Se a publicação precisar do código composto `segmentCode.categoryCode`, ele é montado com os dados da Segmentação.

### 3.3 Segment e Category externos

Segment e Category são domínios da feature Segmentação do account-service. Cada Category pertence a um Segment. Toggles guarda somente os identificadores externos necessários para vincular Toggle e Category; não duplica esses cadastros.

### 3.4 Tipo de Configuração compartilhado

Tipo de Configuração classifica cada configuração como **Técnica** ou **Negócio**. A tabela do catálogo pertence à Foundation e segue o padrão já usado para Categoria no Workspace. Chaves e Toggles referenciam o mesmo catálogo; cada feature não mantém sua própria tabela nem enumera esses valores em uma tabela local.

A referência em Toggle é conceitualmente `configuration_type_identifier`. A forma física da referência deve seguir o padrão da Foundation e a separação de schemas adotada pela API. Esta classificação é independente da Category da Segmentação, que organiza Toggles por Segment.

### 3.5 ToggleValue e tipo de conteúdo

ToggleValue representa a configuração de um Toggle em um ambiente. Contém `id` interno, `toggle_id` (FK local), `environment_identifier` externo, estado ligado/desligado, conteúdos para os estados ligado/desligado, tipo de conteúdo e dados de criação/alteração.

Tipos iniciais propostos: BOOLEAN, STRING, INTEGER e JSON. O tipo pertence a ToggleValue, pois a configuração é por ambiente. O conteúdo deve corresponder ao tipo. Não há JSON Schema configurável nesta versão.

### 3.6 ToggleValueRule e regra externa

A definição da regra pertence ao motor externo. ToggleValueRule associa um ToggleValue a uma regra externa e guarda seu rule_identifier e nome usados na publicação. Cada ToggleValue pode ter zero ou várias associações. Cada ambiente mantém seu conjunto próprio; uma regra de piloto em DEV não é adicionada automaticamente em HML ou PROD. A regra é opcional: sem vínculo, o estado da Toggle continua determinando o conteúdo aplicável (ligado ou desligado). A tabela local não armazena a definição da regra.

## 4. Regras de negócio

1. O nome do Toggle é único dentro da aplicação: `UNIQUE(application_identifier, name)`.
2. O identifier do Toggle permanece estável entre ambientes.
3. Cada Toggle referencia um Segment externo.
4. Cada Toggle referencia um Tipo de Configuração do catálogo compartilhado da Foundation.
5. O Tipo de Configuração indica se o Toggle é Técnico ou de Negócio. O mesmo catálogo é usado por Chaves e Toggles.
6. Tipo de Configuração não é a Category da Segmentação. A Category classifica o Toggle dentro do Segment.
7. Um Toggle pode ter zero ou várias Category associadas por ToggleCategory.
8. Todas as Category de um Toggle devem pertencer ao Segment referenciado pelo Toggle.
9. A mesma Category externa pode ser associada a vários Toggles. O catálogo não é duplicado.
10. Um Toggle pode ter no máximo um ToggleValue por ambiente: `UNIQUE(toggle_id, environment_identifier)`.
11. ToggleValue ausente significa que ainda não há configuração naquele ambiente.
12. Criar ou alterar ToggleValue não altera valores de outros ambientes.
13. Estado, conteúdo e tipo pertencem a ToggleValue. As regras são associadas por ToggleValueRule.
14. Aplicação, Workspace, ambiente, Segment e Category são referências externas. Não são tabelas locais neste modelo.
15. Cada ToggleValueRule armazena o rule_identifier da regra definida no motor externo.
16. O conteúdo deve corresponder ao tipo selecionado. JSON é aceito sem schema configurável.

## 5. Relações e restrições

| Relação | Cardinalidade | Regra |
|---|---:|---|
| Tipo de Configuração da Foundation → Toggle | 1:N | Cada Toggle referencia uma opção do catálogo compartilhado: Técnica ou Negócio. |
| Segment externo → Toggle | 1:N | Cada Toggle pertence a um Segment. |
| Segment externo → Category externa | 1:N | Relação mantida pela Segmentação. |
| Toggle → ToggleCategory | 1:0..N | Um Toggle pode ter zero ou várias categorias associadas. |
| Category externa → ToggleCategory | 1:0..N | Uma Category pode classificar vários Toggles. |
| Toggle → ToggleValue | 1:N | Um Toggle pode ter valores em vários ambientes. |
| Tipo de conteúdo → ToggleValue | 1:N | Cada valor usa um tipo do catálogo Toggles. |
| ToggleValue → ToggleValueRule | 1:0..N | Cada valor pode manter zero ou várias regras externas. |
| ToggleValueRule → regra externa | N:1 | Cada vínculo aponta para regra do motor externo. |

A validação de ToggleCategory confirma que o Segment da Category é igual ao Segment do Toggle. Não há chave estrangeira física para Segment ou Category neste modelo, pois pertencem a outro domínio/serviço. O Tipo de Configuração é um catálogo compartilhado e mantido pela Foundation; a forma de referência física deve seguir o padrão adotado por ela e a separação de schemas. Para referências externas, usar `<dominio>_identifier` e persistir exatamente o identificador e o tipo fornecidos pela API dona, sem convertê-los para um ID local. Para relações locais, usar `id` e `<entidade>_id`.

## 6. Integração com a API de Regras

A definição e a execução das regras pertencem à API de Regras. Toggles guarda somente o identificador externo e o nome usado na publicação. A API de Regras mantém uma tabela própria de uso, para localizar quais configurações dependem de cada regra sem consultar todas as APIs em tempo real.

### 6.1 Registro de uso

Cada registro representa o uso ativo de uma regra por uma Feature consumidora, em um ambiente. A tabela pertence à API de Regras e aceita diferentes tipos de Feature. Ela contém:

- `workspace_identifier`: Workspace dono do vínculo;
- `application_identifier`: aplicação dona do vínculo;
- `environment_identifier`: ambiente em que o vínculo existe;
- `consumer_feature_type`: tipo da Feature consumidora, por exemplo `TOGGLES`;
- `consumer_feature_identifier`: identificador da Feature consumidora; para Toggles, é o identificador estável da Toggle;
- `rule_identifier`: identificador da regra na API de Regras;
- datas de criação e atualização, se necessárias.

A combinação `(workspace_identifier, application_identifier, environment_identifier, consumer_feature_type, consumer_feature_identifier, rule_identifier)` deve ser única. Os campos de escopo e os identificadores fazem parte da mesma chave composta; nenhum deles é único isoladamente. Assim, a mesma Feature pode usar várias regras, e uma regra pode ser usada por várias Features e ambientes.

A tabela de uso guarda somente os vínculos ativos. Ela não guarda o evento recebido. A API de Regras mantém o `event_id` processado em uma tabela de entrada/idempotência separada, na mesma transação que altera os vínculos. Se receber novamente o mesmo `event_id`, retorna sucesso sem aplicar as mudanças outra vez. A tabela de uso não depende de uma chave estrangeira para dados da API de Configuração.

### 6.2 Outbox genérica da API de Configuração

A API de Configuração mantém uma única tabela Outbox genérica para os eventos que ela produz, incluindo alterações que devem ser auditadas e mudanças no uso de regras. A Lib de Auditoria existente continua responsável pelo fluxo de auditoria; a Configuration não cria um segundo worker nem uma implementação paralela de auditoria. O worker de uso da Configuration processa os eventos `USAGE` e chama a API de Regras.

- `AUDIT`: evento de alteração de chave ou Toggle tratado pela Lib de Auditoria, conforme o contrato e o fluxo já usados pela plataforma;
- `USAGE`: evento de inclusão ou remoção de vínculo processado pelo worker de uso da Configuration.

A tabela representa eventos de integração, não tarefas arbitrárias. Um modelo conceitual é:

| Campo | Uso |
|---|---|
| `event_id` | Identificador único e estável do evento; também é a chave de idempotência nas tentativas |
| `aggregate_type` | Tipo da origem, por exemplo `TOGGLE`, `TOGGLE_VALUE` ou `KEY` |
| `aggregate_identifier` | Identificador da entidade alterada |
| `event_type` | Tipo de roteamento: `AUDIT` ou `USAGE` |
| `payload` | Dados específicos do evento, em JSON |
| `status` | Estado de publicação, por exemplo `PENDING`, `PROCESSING`, `PROCESSED` ou `FAILED` |
| `attempts` | Número de tentativas de envio |
| `created_at` | Data e hora de gravação do evento |
| `processed_at` | Data e hora de confirmação do envio |
| `last_error` | Última falha, quando houver |

A forma física e os tipos das colunas devem seguir o padrão adotado pela API de Configuração e pela Lib de Auditoria. O `event_id` permanece igual em todas as tentativas do mesmo evento. A Lib de Auditoria trata os registros `AUDIT`; o worker de uso seleciona registros `USAGE`. Cada consumidor atualiza o estado do evento sob sua responsabilidade. Falhas mantêm o evento para nova tentativa; após o limite definido, o evento fica em `FAILED` para alerta e reprocessamento. Nenhum evento deve ser descartado silenciosamente.

Ao salvar uma alteração, a API de Configuração grava os dados da configuração e os eventos necessários na mesma transação local. Se uma edição de Toggle gerar tanto auditoria quanto mudança de uso, grava dois registros na mesma transação: um `AUDIT`, tratado pela Lib de Auditoria, e um `USAGE`, tratado pelo worker de uso. A Lib de Auditoria deve usar a Outbox genérica da Configuration para esse fluxo, sem criar uma segunda tabela ou um segundo worker de auditoria. O contrato físico precisa ser compatível com a biblioteca; os campos específicos de auditoria ficam no payload `AUDIT).

Um evento `USAGE` pode agrupar as mudanças de regras da edição em uma lista. Cada item contém `rule_identifier` e a ação `ADD` ou `REMOVE`. O evento também contém `consumer_feature_type`, `consumer_feature_identifier`, `workspace_identifier`, `application_identifier` e `environment_identifier`. Para Toggles, o tipo é `TOGGLES` e o identificador é o da Toggle. Outras Features podem usar a mesma tabela de uso, informando seu próprio tipo e identificador.

Para a V1, o worker `USAGE` chama a API de Regras por HTTP com a lista de mudanças e o `event_id`. A API de Regras aplica a lista e registra o `event_id` na mesma transação. Depois do commit, responde com sucesso. Se a chamada falhar ou expirar, o worker repete o envio com o mesmo `event_id`. Se Regras tiver feito o commit e a resposta se perder, a repetição não duplica o uso.

```json
{
  "event_id": "identificador-estavel-do-evento",
  "event_type": "USAGE",
  "consumer_feature_type": "TOGGLES",
  "consumer_feature_identifier": "identificador-da-toggle",
  "workspace_identifier": "identificador-do-workspace",
  "application_identifier": "identificador-da-aplicacao",
  "environment_identifier": "identificador-do-ambiente",
  "changes": [
    {
      "rule_identifier": "identificador-da-regra",
      "action": "ADD"
    },
    {
      "rule_identifier": "outro-identificador-de-regra",
      "action": "REMOVE"
    }
  ]
}
```

O diagrama resume os dois consumidores. A Lib de Auditoria trata `AUDIT`; o worker de uso envia `USAGE` à API de Regras.

```mermaid
sequenceDiagram
    participant C as API de Configuração
    participant O as Outbox genérica
    participant L as Lib de Auditoria
    participant W as Worker de uso
    participant R as API de Regras
    C->>C: Salva configuração alterada
    C->>O: Grava AUDIT e USAGE na mesma transação
    O->>L: Disponibiliza evento AUDIT
    L->>L: Executa o fluxo de auditoria existente
    O->>W: Disponibiliza evento USAGE
    W->>R: Envia lista e event_id por HTTP
    R->>R: Atualiza uso e registra event_id
    R-->>W: Confirma após o commit
    W->>O: Marca USAGE como processado
```

### 6.3 Desativação ou remoção de uma regra

Antes de desativar ou remover uma regra, a API de Regras consulta sua tabela de uso. Se existir ao menos um vínculo ativo, bloqueia a operação e retorna as referências das Features e o escopo afetado. A regra não é removida em cascata quando uma Toggle é editada. Ao remover uma regra da lista da Toggle, a API de Configuração grava a alteração e um evento `USAGE` com ação `REMOVE`; o worker remove apenas aquele vínculo em Regras. A regra continua existindo. A remoção física de uma regra vinculada não é permitida.

A tabela de uso é atualizada por eventos assíncronos. Um evento `ADD` pendente pode ainda não aparecer na consulta de uso. Portanto, a API de Regras não deve tratar uma consulta vazia como prova suficiente enquanto houver sincronização pendente. O fluxo de desativação precisa coordenar novas inclusões com o bloqueio da regra ou aguardar a confirmação de eventos pendentes antes de concluir a operação. Essa coordenação permanece como decisão da V1.

## 7. Pontos para próxima revisão

- Confirmar os identificadores e nomes oficiais das opções do catálogo da Foundation para Técnica e Negócio.
- Definir se os conteúdos ligado e desligado são obrigatórios para todos os tipos.
- Definir como promover ToggleValue e suas regras entre ambientes.
- Definir histórico e auditoria de alterações em categorias e regras.
- Definir prazo de retenção da Outbox genérica e procedimento de alerta/reprocessamento após falhas.
- Confirmar nomes e tipos físicos dos campos da Outbox e do registro de eventos processados na API de Regras.
- Definir como a API de Regras coordena eventos `ADD` pendentes e novas inclusões com a desativação de uma regra.
- Definir como validar referências se um Segment ou Category for alterado ou removido.
- Definir regras de exclusão lógica e remoção de ToggleValue.
- Confirmar nomes físicos, tipos de coluna e contratos de API.
