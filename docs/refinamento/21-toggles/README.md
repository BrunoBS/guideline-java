# Refinamento 21 — Toggles

> **Versão V1 — proposta de modelo em revisão.**

## Leitura recomendada

1. Leia [Regras de negócio e modelo V1](regras-negocio-modelo_V1.md).
2. Consulte o [modelo de dados Mermaid](diagramas/modelo-dados.mmd).

## Decisões registradas

- Um Toggle é único por aplicação e mantém o mesmo `identifier` entre ambientes.
- Cada Toggle referencia um Segment da feature Segmentação.
- Um Toggle pode se associar a zero ou várias Category, todas do mesmo Segment.
- ToggleCategory guarda o vínculo com o identificador externo da Category. Toggles não duplica o catálogo de Segmentação.
- ToggleValue mantém estado, conteúdos, tipo de conteúdo e regras por ambiente.
- Tipo de conteúdo: BOOLEAN, STRING, INTEGER ou JSON. Não há editor de JSON Schema nesta proposta.
- Referências a aplicação, Workspace, ambiente, Segment e Category usam o identificador e o tipo fornecidos pelos domínios donos. As tabelas locais mantêm `id` interno; referências externas usam o sufixo `_identifier`.
- A API de Configuração mantém uma Outbox genérica. A Lib de Auditoria trata `AUDIT`; o worker de uso trata `USAGE`. Uma edição pode gravar os dois tipos na mesma transação.
- A API de Regras mantém uso por escopo e Feature consumidora. O vínculo único inclui Workspace, aplicação, ambiente, tipo e identificador da Feature e identificador da regra.

## Estado do refinamento

Esta é uma base para revisão. O modelo registra a Outbox genérica e o vínculo de uso de regras. Regras de publicação, histórico de alterações, exclusão e contratos de API ainda precisam de refinamento.
