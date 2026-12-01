# Refinamento 03 — Painel do Pânico e Contingência

> Refinamento funcional e técnico para validação. Não descreve serviços produtivos.

## Leitura recomendada

1. Abra a [apresentação HTML](visualizacao.html) para uma visão navegável dos fluxos, regras, transações e pontos pendentes.
2. Consulte [Regras de negócio e modelo V1](regras-negocio-modelo_V1.md), fonte canônica para comportamento, invariantes e decisões propostas.
3. Consulte o [refinamento técnico](refinamento-tecnico.md) para acesso a DynamoDB, concorrência, Redis, histórico, auditoria e recuperação.
4. Edite os diagramas Mermaid na pasta [diagramas](diagramas/):
   - [arquitetura](diagramas/arquitetura.mmd)
   - [modelo físico e lógico](diagramas/modelo-dados.mmd)
   - [itens e chaves PK/SK](diagramas/itens-pk-sk.mmd)
   - [criação](diagramas/criacao-painel.mmd)
   - [consulta e listagem](diagramas/consulta-listagem.mmd)
   - [edição A,B,C → A,B,D](diagramas/edicao-painel.mmd)
   - [fluxo compacto de edição](diagramas/fluxo-edicao.mmd)
   - [inclusão de configuração](diagramas/inclusao-configuracao.mmd)
   - [exclusão de configuração](diagramas/exclusao-configuracao.mmd)
   - [exclusão do painel](diagramas/exclusao-painel.mmd)
   - [acionamento](diagramas/acionamento.mmd)
   - [desativação e encerramento](diagramas/encerramento.mmd)
   - [contingência individual](diagramas/contingencia.mmd)
   - [publicação oficial](diagramas/publicacao-oficial.mmd)
   - [resolução do cache](diagramas/resolucao-cache.mmd)
   - [histórico e auditoria](diagramas/historico-auditoria.mmd)
5. Experimente o [protótipo Painel do Pânico MFE](../../../prototypes/plataforma-mfe/painel-do-panico-mfe/index.html). Ele usa dados fictícios e estado local do navegador.

## Fonte de verdade e limites

- `regras-negocio-modelo_V1.md` é a fonte canônica. A apresentação resume esse documento e não cria regras próprias.
- `refinamento-tecnico.md` detalha caminhos técnicos e registra decisões ainda abertas.
- Os arquivos `.mmd` são editáveis e independentes da apresentação.
- O protótipo não chama APIs, Redis, DynamoDB, filas, API de Chaves ou Audit Service.
- Painel do Pânico e Contingência Individual são funcionalidades diferentes. O primeiro aplica valores em grupo; a segunda altera uma chave por vez.
- A configuração oficial permanece sob responsabilidade da API de Chaves. O publicador do cliente grava a configuração oficial no Redis do cliente.

## Organização da interface

A entrada do MFE apresenta dois cards: **Painel do Pânico** e **Contingência**. A tela Painel do Pânico remove totalizadores e o card de intervenções; mantém **Criar novo painel** e uma grade com seleção, coluna Liga/desliga com switch, nome do painel, segmento, intervenção, configurações e ações. A grade mantém espaço para cerca de dez linhas visíveis. A rolagem fica na página, não dentro do quadro da tabela. Os filtros aparecem nesta ordem: **Segmento**, **Nome do painel** e **Intervenção**. No filtro **Todas**, a coluna Selecionar mostra um traço, sem checkbox. Os filtros **Intervenção aberta** e **Intervenção não iniciada** mostram checkboxes para seleção múltipla. Os filtros **Intervenção aberta** e **Intervenção não iniciada** habilitam a seleção do grupo e exibem, abaixo da grade, **Encerrar intervenção** ou **Abrir intervenção**. O menu de cada linha mantém **Detalhes**, **Iniciar intervenção** ou **Encerrar intervenção** conforme o status, **Editar**, **Histórico** e **Excluir**. A ação de intervenção aparece em qualquer filtro. A tela de detalhe tem as abas **Detalhes** e **Histórico**. A aba **Detalhes** mostra as configurações sem schema; a aba **Histórico** lista os eventos do painel. A ação disponível depende do estado: **Iniciar intervenção** se não iniciada; **Encerrar intervenção** se aberta. A coluna **Liga/desliga** controla o painel e fica habilitada durante uma intervenção aberta.

A seção **Contingência** apresenta dois cards: **Contingência individual** e **Histórico de contingências**. A operação individual filtra conta, aplicação e ambiente, consulta as chaves disponíveis no cache e exibe os resultados em uma grade. A ação **Editar** abre um formulário com nome e identificador em texto, valor atual em textarea desativada e somente o novo valor editável. Ao salvar, o sistema publica a contingência e registra um evento. O histórico mostra esses eventos em timeline vertical, com filtros por conta, aplicação, ambiente e período de 10, 30, 60, 90 ou 180 dias. O detalhe e o histórico de cada painel permanecem no contexto do Painel do Pânico.

## Estado das decisões

O escopo, isolamento, identidade UUID, valores JSON tipados, prioridade de resolução, ownership persistente e independência de chamadas síncronas são regras deste refinamento. O fluxo funcional separa estado da intervenção e estado de ativação do painel: iniciar a intervenção não altera o cache; ativar/desativar o painel grava os valores configurados; encerrar a intervenção remove as sobrescritas do painel. Persistência dos estados, origem local do schema, limites funcionais, protocolo de publicação ordenada, distribuição dos cinco grupos e contratos completos de evento ainda precisam de validação. Leia a seção “Propostas e pendências” na fonte canônica antes de tratar essas opções como decisão de produto.
