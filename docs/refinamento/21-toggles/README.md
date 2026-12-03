# Refinamento 21 — Toggles

> **Versão V1 — proposta de modelo em revisão.**

## Leitura recomendada

1. Leia [Regras de negócio e modelo V1](regras-negocio-modelo_V1.md).
2. Consulte o [modelo de dados Mermaid](diagramas/modelo-dados.mmd).

## Decisões registradas

- Um Toggle é único por aplicação e mantém a mesma identidade entre ambientes.
- Cada Toggle referencia um Segment da feature Segmentação.
- Um Toggle pode se associar a zero ou várias Category, todas do mesmo Segment.
- ToggleCategory guarda o vínculo com o identificador externo da Category. Toggles não duplica o catálogo de Segmentação.
- ToggleValue mantém estado, conteúdos, tipo de conteúdo e regras por ambiente.
- Tipo de conteúdo: BOOLEAN, STRING, INTEGER ou JSON. Não há editor de JSON Schema nesta proposta.
- Workspace, aplicação, ambiente, Segment e Category são referências externas; não são tabelas locais neste modelo.

## Estado do refinamento

Esta é uma base para revisão. Regras de publicação, histórico de alterações, exclusão, auditoria e contratos de API ainda precisam de refinamento.
