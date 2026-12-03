# Feature Toggles — Regras de negócio e modelo

> **Versão V1 — proposta em revisão.**
>
> Esta versão registra as decisões discutidas até agora. Ela não define contratos de API nem implementação produtiva.

## 1. Objetivo

Toggles mantém um cadastro único por aplicação e uma configuração por ambiente. Cada Toggle pertence a um Segment da feature Segmentação e pode ser associado a várias Category desse mesmo Segment. Cada ambiente pode ter estado, conteúdo, tipo de conteúdo e regras externas próprios.

## 2. Modelo conceitual

```text
SEGMENT (Segmentação, externo)
  ├── CATEGORY (Segmentação, externa)
  │     └── TOGGLE_CATEGORY (associação local)
  └── TOGGLE
        ├── referência ao Segment
        ├── zero ou várias TOGGLE_CATEGORY
        └── TOGGLE_VALUE (um por ambiente)
              ├── estado e conteúdos
              ├── tipo de conteúdo
              └── TOGGLE_VALUE_RULE (regras externas do ambiente)
```

A relação Segment–Category é mantida pela feature Segmentação. Toda Category associada a um Toggle deve pertencer ao Segment referenciado pelo próprio Toggle. Os identificadores desses domínios são externos; não são chaves estrangeiras locais.

## 3. Entidades

### 3.1 Toggle

Representa a identidade lógica do toggle, sem dados que variam por ambiente.

Campos conceituais: `id` interno; `identifier` UUID estável entre ambientes; `application_identifier` e `workspace_identifier` fornecidos por APIs externas; `segment_identifier` externo; nome; descrição de até 512 caracteres; dados de criação, alteração e exclusão lógica.

Cada Toggle referencia um Segment. O modelo não copia o cadastro do Segment para Toggles.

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

### 3.4 ToggleValue e tipo de conteúdo

ToggleValue representa a configuração de um Toggle em um ambiente. Contém `id` interno, `toggle_id` (FK local), `environment_identifier` externo, estado ligado/desligado, conteúdos para os estados ligado/desligado, tipo de conteúdo e dados de criação/alteração.

Tipos iniciais propostos: BOOLEAN, STRING, INTEGER e JSON. O tipo pertence a ToggleValue, pois a configuração é por ambiente. O conteúdo deve corresponder ao tipo. Não há JSON Schema configurável nesta versão.

### 3.5 ToggleValueRule e regra externa

A definição da regra pertence ao motor externo. ToggleValueRule associa um ToggleValue a uma regra externa e guarda seu rule_identifier e nome usados na publicação. Cada ToggleValue deve ter uma ou mais associações. Cada ambiente mantém seu conjunto próprio; uma regra de piloto em DEV não é adicionada automaticamente em HML ou PROD. A tabela local não armazena a definição da regra.

## 4. Regras de negócio

1. O nome do Toggle é único dentro da aplicação: `UNIQUE(application_identifier, name)`.
2. O identifier do Toggle permanece estável entre ambientes.
3. Cada Toggle referencia um Segment externo.
4. Um Toggle pode ter zero ou várias Category associadas por ToggleCategory.
5. Todas as Category de um Toggle devem pertencer ao Segment referenciado pelo Toggle.
6. A mesma Category externa pode ser associada a vários Toggles. O catálogo não é duplicado.
7. Um Toggle pode ter no máximo um ToggleValue por ambiente: `UNIQUE(toggle_id, environment_identifier)`.
8. ToggleValue ausente significa que ainda não há configuração naquele ambiente.
9. Criar ou alterar ToggleValue não altera valores de outros ambientes.
10. Estado, conteúdo e tipo pertencem a ToggleValue. As regras são associadas por ToggleValueRule.
11. Aplicação, Workspace, ambiente, Segment e Category são referências externas. Não são tabelas locais neste modelo.
12. Cada ToggleValueRule armazena o rule_identifier da regra definida no motor externo.
13. O conteúdo deve corresponder ao tipo selecionado. JSON é aceito sem schema configurável.

## 5. Relações e restrições

| Relação | Cardinalidade | Regra |
|---|---:|---|
| Segment externo → Toggle | 1:N | Cada Toggle pertence a um Segment. |
| Segment externo → Category externa | 1:N | Relação mantida pela Segmentação. |
| Toggle → ToggleCategory | 1:0..N | Um Toggle pode ter zero ou várias categorias associadas. |
| Category externa → ToggleCategory | 1:0..N | Uma Category pode classificar vários Toggles. |
| Toggle → ToggleValue | 1:N | Um Toggle pode ter valores em vários ambientes. |
| Tipo de conteúdo → ToggleValue | 1:N | Cada valor usa um tipo do catálogo Toggles. |
| ToggleValue → ToggleValueRule | 1:N | Cada valor mantém seu próprio conjunto de regras externas. |
| ToggleValueRule → regra externa | N:1 | Cada vínculo aponta para regra do motor externo. |

A validação de ToggleCategory confirma que o Segment da Category é igual ao Segment do Toggle. Não há chave estrangeira física para Segment ou Category neste modelo, pois pertencem a outro domínio/serviço. Para referências externas, usar `<dominio>_identifier` e persistir exatamente o identificador e o tipo fornecidos pela API dona, sem convertê-los para um ID local. Para relações locais, usar `id` e `<entidade>_id`.

## 6. Pontos para próxima revisão

- Definir se os conteúdos ligado e desligado são obrigatórios para todos os tipos.
- Definir como promover ToggleValue e suas regras entre ambientes.
- Definir histórico e auditoria de alterações em categorias e regras.
- Definir como validar referências se um Segment ou Category for alterado ou removido.
- Definir regras de exclusão lógica e remoção de ToggleValue.
- Confirmar nomes físicos, tipos de coluna e contratos de API.
