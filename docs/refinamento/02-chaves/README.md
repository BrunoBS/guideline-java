# Refinamento 02 — Chaves

> **Versão V2 — regras consolidadas para revisão do time.**
>
> A V2 reúne o modelo de identidade global da chave, valores ambientais,
> JSON Schema, revisão, promoção, auditoria e experiência de edição.
> O documento histórico V1 é preservado.

## Leitura recomendada

1. Comece pela [apresentação HTML](visualizacao.html), preparada para reunião e revisão com o time.
2. Use [Regras de Negócio e Modelo V2](regras-negocio-modelo_V2.md) como fonte canônica das regras, invariantes, entidades e fluxos.
3. Consulte o [refinamento técnico](refinamento-tecnico.md) para persistência JSON, validação, cache, eventos, API e limites da implementação.
4. Abra os arquivos editáveis em [diagramas](diagramas/):
   - [modelo de dados](diagramas/modelo-dados.mmd);
   - [escrita, validação e persistência](diagramas/fluxo-escrita-cache.mmd);
   - [editor Schema, Formulário e JSON](diagramas/fluxo-editor-json-schema.mmd).
5. Consulte o [protótipo navegável atual de Chaves](../../../prototypes/plataforma-mfe/chaves-mfe/index.html) para a experiência de interface.

## Fonte de verdade e histórico

- `regras-negocio-modelo_V2.md` é a fonte canônica das regras funcionais e invariantes consolidados.
- `refinamento-tecnico.md` complementa a V2 e registra o que ainda exige contrato técnico antes da implementação.
- `visualizacao.html` é uma apresentação de leitura. Não contém regra exclusiva.
- Os arquivos Mermaid são fontes editáveis dos diagramas.
- O protótipo atual está no diretório `prototypes/plataforma-mfe/chaves-mfe`; a antiga tela estática em `prototipo/index.html` é apenas referência histórica e não representa a interface vigente.
- `modelo_dados_chaves_V1.md` permanece inalterado como histórico, não como fonte vigente.

## Estrutura

- README.md — índice e orientação de leitura
- regras-negocio-modelo_V2.md — regras consolidadas, modelo e cenários
- refinamento-tecnico.md — decisões técnicas, fluxos e pendências de implementação
- visualizacao.html — apresentação navegável para o time
- diagramas/ — fontes editáveis
- modelo_dados_chaves_V1.md — histórico preservado
- prototipo/index.html — protótipo estático antigo, mantido como histórico
