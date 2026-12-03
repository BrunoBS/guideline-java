# Refinamento 21 — Toggles

> **Versão V1 — proposta inicial de modelo para revisão.**
>
> Este documento registra a primeira modelagem da feature Toggles. Os nomes de campos são conceituais e ainda podem mudar durante o refinamento.

## Leitura recomendada

1. Leia [Regras de negócio e modelo V1](regras-negocio-modelo_V1.md).
2. Consulte o [modelo de dados Mermaid](diagramas/modelo-dados.mmd).

## Decisões registradas

- Um Toggle é único por aplicação e mantém a mesma identidade entre ambientes.
- ToggleValue mantém estado, conteúdos e tipo de conteúdo por ambiente.
- O tipo de conteúdo usa um novo catálogo da feature Toggles: boolean, string, integer ou JSON. Não há editor de JSON Schema nesta proposta.
- Categoria reutiliza o catálogo existente na feature Chaves, com as categorias técnica e de negócio.
- Cada ToggleValue mantém seu conjunto próprio de vínculos com regras do motor externo; os conjuntos podem variar por ambiente.
- Workspace, aplicação e ambiente são referências obtidas por APIs externas; este modelo não cria tabelas locais para esses recursos.

## Estado do refinamento

Esta é uma base para revisão. Regras de publicação, histórico de alterações de regra, exclusão, auditoria e contratos de API ainda precisam de refinamento.
