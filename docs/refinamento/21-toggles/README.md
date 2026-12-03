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
- Referências a aplicação, Workspace, ambiente, Segment e Category usam os identificadores externos dos domínios donos. As tabelas locais mantêm `id` interno.

## Estado do refinamento

Esta é uma base para revisão. Regras de publicação, histórico de alterações, exclusão, auditoria e contratos de API ainda precisam de refinamento.
