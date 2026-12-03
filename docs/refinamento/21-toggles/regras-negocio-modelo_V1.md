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

A definição da regra pertence ao motor externo. ToggleValueRule associa um ToggleValue a uma regra externa e guarda seu rule_identifier e nome usados na publicação. Cada ToggleValue deve ter uma ou mais associações. Cada ambiente mantém seu conjunto próprio; uma regra de piloto em DEV não é adicionada automaticamente em HML ou PROD. A tabela local não armazena a definição da regra.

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
| ToggleValue → ToggleValueRule | 1:N | Cada valor mantém seu próprio conjunto de regras externas. |
| ToggleValueRule → regra externa | N:1 | Cada vínculo aponta para regra do motor externo. |

A validação de ToggleCategory confirma que o Segment da Category é igual ao Segment do Toggle. Não há chave estrangeira física para Segment ou Category neste modelo, pois pertencem a outro domínio/serviço. O Tipo de Configuração é um catálogo compartilhado e mantido pela Foundation; a forma de referência física deve seguir o padrão adotado por ela e a separação de schemas. Para referências externas, usar `<dominio>_identifier` e persistir exatamente o identificador e o tipo fornecidos pela API dona, sem convertê-los para um ID local. Para relações locais, usar `id` e `<entidade>_id`.

## 6. Pontos para próxima revisão

- Confirmar os identificadores e nomes oficiais das opções do catálogo da Foundation para Técnica e Negócio.
- Definir se os conteúdos ligado e desligado são obrigatórios para todos os tipos.
- Definir como promover ToggleValue e suas regras entre ambientes.
- Definir histórico e auditoria de alterações em categorias e regras.
- Definir como validar referências se um Segment ou Category for alterado ou removido.
- Definir regras de exclusão lógica e remoção de ToggleValue.
- Confirmar nomes físicos, tipos de coluna e contratos de API.
