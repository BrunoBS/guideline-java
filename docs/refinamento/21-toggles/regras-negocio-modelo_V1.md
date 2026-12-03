# Feature Toggles — Regras de negócio e modelo

> **Versão V1 — proposta inicial para revisão.**
>
> Esta versão registra as decisões discutidas até agora. Ela não define contratos de API nem implementação produtiva.

## 1. Objetivo

A feature Toggles administra um cadastro único por aplicação e mantém uma configuração própria em cada ambiente. A configuração de cada ambiente pode ter estado, conteúdo, tipo de conteúdo e regra externa próprios.

## 2. Modelo conceitual

```text
APLICAÇÃO (referência externa)
    └── TOGGLE (identidade única por aplicação)
         ├── CATEGORIA (catálogo existente de Chaves)
         ├── TAG (escopo do Workspace)
         └── TOGGLE_VALUE (um por ambiente)
              ├── estado ligado/desligado
              ├── conteúdo quando ligado/desligado
              ├── tipo de conteúdo
              └── conjunto de regras (ToggleValueRule)
```

## 3. Entidades

### 3.1 Toggle

Representa a identidade lógica do toggle, sem dados que variam por ambiente.

Campos conceituais:

- identificador interno;
- identificador global estável entre ambientes;
- identificador da aplicação, obtido pela API externa;
- identificador do Workspace, obtido pela API externa, quando necessário ao escopo;
- nome;
- descrição, com até 512 caracteres;
- referência à categoria existente em Chaves;
- dados de criação, alteração e exclusão lógica.

### 3.2 ToggleValue

Representa a configuração do Toggle em um ambiente.

Campos conceituais:

- identificador interno;
- referência ao Toggle;
- identificador do ambiente, obtido pela API externa;
- estado ligado ou desligado;
- conteúdo para o estado ligado;
- conteúdo para o estado desligado;
- referência ao novo catálogo de tipos de conteúdo;
- dados de criação e alteração.

O conteúdo pode ser booleano, texto, número inteiro ou JSON. O tipo escolhido deve ser compatível com os conteúdos armazenados. Esta proposta não inclui um campo de JSON Schema nem validação de estrutura definida pelo usuário.

### 3.3 Categoria

Toggle reutiliza o catálogo de categoria já usado por Chaves. As categorias discutidas são técnica e negócio. Esta proposta não cria uma segunda tabela de categoria.

### 3.4 Tipo de conteúdo

A feature Toggles terá um novo catálogo de tipo de conteúdo. Valores iniciais propostos:

- boolean;
- string;
- integer;
- JSON.

O tipo fica em ToggleValue, pois pertence à configuração de cada ambiente. Assim, os ambientes podem evoluir seus conteúdos sem alterar o cadastro global do Toggle.

### 3.5 Tag e ToggleTag

Tag classifica Toggle e tem escopo de Workspace. ToggleTag representa a associação muitos-para-muitos entre Toggle e Tag. A definição física do catálogo Tag deve seguir a decisão de compartilhamento de dados entre as features.

### 3.6 ToggleValueRule e regra externa

A definição da regra pertence ao motor externo. A tabela local ToggleValueRule associa um ToggleValue a uma regra externa e guarda o identificador e o nome usados na publicação. Um ToggleValue pode ter várias associações. Cada ambiente mantém seu próprio conjunto; adicionar uma regra de piloto em DEV não a adiciona automaticamente em HML ou PROD.

A tabela local não armazena a definição da regra. O histórico de inclusão e remoção de vínculos será refinado em etapa posterior.

## 4. Regras de negócio

1. O nome do Toggle é único dentro da aplicação: `UNIQUE(application_id, name)`.
2. O identificador global do Toggle permanece estável entre ambientes.
3. Um Toggle pode ter no máximo um ToggleValue por ambiente: `UNIQUE(toggle_id, environment_id)`.
4. Um ToggleValue ausente significa que ainda não há configuração para aquele ambiente.
5. Criar ou alterar um ToggleValue não cria nem altera valores em outros ambientes.
6. Estado, conteúdos e tipo de conteúdo pertencem ao ToggleValue. As regras são associadas por ToggleValueRule.
7. A categoria pertence ao Toggle e reutiliza o catálogo de Chaves.
8. Tags são associadas ao Toggle por ToggleTag e respeitam o escopo do Workspace.
9. Aplicação, ambiente e Workspace são referências externas. Não são tabelas locais neste modelo.
10. Cada linha de ToggleValueRule armazena a referência e o nome de uma regra definida no motor externo.
11. A validação deve conferir se o conteúdo corresponde ao tipo selecionado. JSON é aceito como conteúdo JSON, sem schema configurável nesta versão.

## 5. Relações e restrições

| Relação | Cardinalidade | Regra |
|---|---:|---|
| Categoria → Toggle | 1:N | Uma categoria pode classificar vários Toggles. |
| Toggle → ToggleValue | 1:N | Um Toggle pode ter valores em vários ambientes. |
| Tipo de conteúdo → ToggleValue | 1:N | Cada valor usa um tipo do catálogo Toggles. |
| Toggle ↔ Tag | N:N | A associação ocorre por ToggleTag e respeita o Workspace. |
| ToggleValue → ToggleValueRule | 1:N | Cada valor mantém seu conjunto próprio de regras externas. |
| ToggleValueRule → regra externa | N:1 | Cada vínculo aponta para uma regra definida no motor externo. |

As referências a aplicação, Workspace e ambiente são validadas por integração com as APIs responsáveis. Este documento não presume chaves estrangeiras físicas entre serviços.

## 6. Pontos para próxima revisão

- Definir se os conteúdos de ligado e desligado são sempre necessários para todos os tipos.
- Definir como promover um ToggleValue e sua regra entre ambientes.
- Definir histórico e auditoria de inclusão e remoção de regras por ambiente.
- Confirmar se todo ToggleValue deve ter ao menos uma regra ou se o conjunto pode ficar vazio.
- Confirmar se o catálogo Tag será compartilhado com Chaves ou ficará específico de Toggles.
- Definir regras de exclusão lógica e remoção de ToggleValue.
- Confirmar nomes físicos, tipos de coluna e contratos de API.
