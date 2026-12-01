# Refinamento 03 — Painel do Pânico e Contingência

> Material funcional para apresentação do protótipo. Os exemplos usam dados fictícios; não descrevem uma implementação produtiva.

## Acesso rápido

- [Regras, estados e gaps em Markdown](regras-e-fluxos-apresentacao.md)
- [Documentação visual com cards e fluxogramas](../../../prototypes/plataforma-mfe/painel-do-panico-mfe/documentacao.html)
- [Abrir o protótipo Painel do Pânico MFE](../../../prototypes/plataforma-mfe/painel-do-panico-mfe/index.html)
- [Refinamento funcional V1](regras-negocio-modelo_V1.md)
- [Refinamento técnico anterior](refinamento-tecnico.md)
- [Apresentação técnica anterior](visualizacao.html)

## Diagramas Mermaid editáveis

- [Arquitetura](diagramas/arquitetura.mmd)
- [Modelo lógico](diagramas/modelo-dados.mmd)
- [Itens e chaves PK/SK](diagramas/itens-pk-sk.mmd)
- [Criação do painel](diagramas/criacao-painel.mmd)
- [Consulta e listagem](diagramas/consulta-listagem.mmd)
- [Edição A,B,C → A,B,D](diagramas/edicao-painel.mmd)
- [Fluxo compacto de edição](diagramas/fluxo-edicao.mmd)
- [Inclusão de configuração](diagramas/inclusao-configuracao.mmd)
- [Exclusão de configuração](diagramas/exclusao-configuracao.mmd)
- [Exclusão do painel](diagramas/exclusao-painel.mmd)
- [Acionamento](diagramas/acionamento.mmd)
- [Desativação e encerramento](diagramas/encerramento.mmd)
- [Contingência individual](diagramas/contingencia.mmd)
- [Publicação oficial](diagramas/publicacao-oficial.mmd)
- [Resolução do cache](diagramas/resolucao-cache.mmd)
- [Histórico e auditoria](diagramas/historico-auditoria.mmd)

## Escopo para apresentação

Painel do Pânico atua em grupo sobre chaves existentes. Contingência Individual atua em uma chave existente por vez. O usuário informa o valor exato esperado pela chave. A configuração oficial permanece no fluxo de Chaves; os diagramas funcionais descrevem os efeitos no cache.

A região emergencial é lógica e separada da região oficial. Painel e Contingência usam namespaces distintos dentro dela. A distribuição física entre os cinco grupos de resiliência ainda precisa de decisão.

## Estado demonstrativo

O protótipo usa estado local e dados fictícios. Não acessa serviços externos nem altera dados reais. A página de documentação visual reúne as regras atuais de apresentação, os estados por ação e os fluxos completos.
