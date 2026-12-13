# Audit Insights — protótipo de gestão

Tela estática navegável acessível pelo índice de protótipos.
Não acessa banco, API ou cadastro de usuários. Inicia com dados fictícios, explicitamente identificados, conforme solicitação do refinamento.
Os indicadores são calculados localmente sobre o mock ou uma exportação autorizada; dados
importados não são enviados à rede nem persistidos em localStorage.

## Fonte e contrato

Importar um objeto JSON com duas listas:

- events: projeções de AUDIT_EVENT no formato camelCase de EventView.
  Campos obrigatórios: identifier, accountIdentifier, microserviceCode, featureCode,
  resourceIdentifier, eventType, occurredAt e createdAt. Campos opcionais utilizados:
  originEventIdentifier, actorIdentifier, environmentIdentifier, resourceRevision.
- eventTypes: code e settings de AUDIT_EVENT_TYPE. Settings pode ser objeto ou
  JSON serializado; inclui grouping, eventTerminal, outcome e configuração de timeout
  quando existente.

Timestamps precisam de fuso explícito. O recorte diário é America/Sao_Paulo, sete dias
consecutivos da data selecionada. Na importação, a semana começa na segunda-feira da
ocorrência mais recente. Campos do catálogo e referências são validados.
Identifiers repetidos são rejeitados. A exportação deve incluir as raízes e terminais
relacionados mesmo fora da semana: o resultado da operação usa todos os eventos
importados, com coorte definida pelo início. Não é possível garantir completude
de uma exportação manual; a origem deve fornecer uma extração consistente.
Tamanho máximo: 10 MB. Revisões maiores que Number.MAX_SAFE_INTEGER são rejeitadas.

A tela usa códigos e identificadores reais, sem transformá-los em nomes presumidos.
Não inclua dados pessoais desnecessários nem publique exportações no Git.
O campo message não é exibido; o ranking usa o identificador de ator fornecido.

## Indicadores

- Conta é filtro obrigatório. Serviço, feature e ambiente refinam o recorte.
- Cards de chaves, menus, workspaces e aplicações contam CREATED. São criações
  auditadas no período, não o estoque atual.
- O mapeamento dos cards está explícito na função featureCreated. Não cria entradas
  no catálogo nem altera linhas importadas; códigos desconhecidos continuam na tabela
  de features. Confirmar esse vínculo por produtor antes da implementação definitiva.
- Contas criadas aparecem na tabela dinâmica quando há eventos dessa feature.
  A conta continua sendo a do evento, sem inferir escopo global.
- Usuários ativos no período: atores distintos com evento sem origem, ator informado,
  outcome NONE, excluindo AUDIT_RECONCILER. Não soma filhos automáticos.
- Ranking: até dez usuários com mais ações, em ordem decrescente; empates ordenados pelo identificador. Quantidade dessas ações por ator. Não mede navegação nem produtividade.
  Atores técnicos adicionais dependem de classificação externa; ator sozinho não
  comprova uma pessoa humana.
- Distintos semanais são recalculados sobre a seleção inteira, não somados dos dias.
- Operações: raízes agrupadoras iniciadas na semana, incluindo as com filhos da feature
  filtrada. Terminais globais exigem mesmo serviço, feature e recurso da raiz.
  Resultado real prevalece sobre timeout, preservando timeout recuperado.
- Tempo médio: raiz até terminal real de operações com SUCCESS ou FAILURE.
  Timeout e operações abertas não entram na média.
- Timeline de entrega por feature: somente ilustração de tempo acumulado de criação até publicação, com dados de apresentação separados dos eventos.

Snapshots e tombstones não são necessários para essas medidas. Sem cadastro externo
não há estoque atual de usuários ou recursos. Tabelas de fatos ainda são refinamento;
a tela não afirma que a consolidação semanal já esteja implementada.

## Interações e publicação

Importação, filtros, estados vazio/erro, limpeza, gráficos, ranking com detalhamento
e tabela de revisões. Sem dependências externas. Seleção de conta não substitui
autorização: publique somente o código do protótipo, nunca uma exportação.

O workflow deploy-audit-mfe-pages.yml copia esta pasta para audit-dashboard/
no GitHub Pages, junto dos demais protótipos.

## Dados de demonstração

A tela inicia com demo-data.js: duas contas de demonstração, doze atores fictícios,
features PARAMETER_KEY, MENU, WORKSPACE, APPLICATION, ACCOUNT e pacotes PACKAGE,
duas semanas de eventos e operações com sucesso, falha, timeout, ausência de desfecho
e recuperação após timeout. Cada registro segue os mesmos campos de EventView.
Nenhum dado representa atividade real ou evidência de produção. O botão de demonstração
restaura o mock; importar substitui inteiramente o conjunto de dados. Totais nunca são
constantes decorativas: são recalculados pelos mesmos algoritmos do dashboard.

## Timeline de entrega — apenas visualização

A tabela de trajetória foi substituída por timelines horizontais de Chaves e Menus:
Dev (criação), Homo e Prod (publicação final). Os tempos acumulados são exemplos
de apresentação em AUDIT_DEMO_TIMELINES, separados dos eventos. Não são resultados
calculados nem definem ordenação real de ambientes, fechamento de revisão ou regra
de consolidação. O modelo definitivo permanece dinâmico. Ao importar dados reais,
a ilustração não é misturada aos indicadores e fica indisponível.

## Resumo alinhado ao Workspace e períodos

Os doze indicadores do Workspace MFE são apresentados na visão de atividade auditada:
ambientes observados, aplicações/chaves/menus/itens de menu/toggles/rotas/regras criados,
pacotes executados, pendentes e com falha, além de microserviços observados. Mantidos
workspaces criados, contas criadas e usuários com ações: quinze cards visíveis.
Contagens de criações não representam o estoque do cadastro. Pacotes consideram
raízes com feature PACKAGE; executados possuem resultado real, pendentes não têm
desfecho e falhas têm outcome FAILURE. Os códigos adicionais do mock representam
features de demonstração e não afirmam existência de produtores implementados.

Períodos: semana, quinzena, mês, bimestre, trimestre, semestre, ano e personalizado.
Intervalos são inclusivos e suas datas estão sempre visíveis. Semana e quinzena
representam 7/15 dias a partir da data inicial. Demais presets usam meses a partir
da data inicial (com ajuste do dia no mês de destino). Personalizado permite até
três anos. Gráficos: até 15 dias, por dia; até 100 dias, por semana; acima disso,
por mês. Cards e ranking recalculam sobre o intervalo inteiro; distintos não são
somados de resumos diários. Mock permanece restrito às duas semanas demonstrativas;
ampliar o período não cria eventos onde não existem dados.

## Organização do resumo

Resumo dividido em Motor de promoção, Features e Estrutura e uso, com vinte cards.
Motor: pacotes criados, executados, sucesso, falha, pendentes, timeout e taxa de sucesso.
Features: seis contagens de criação e recursos distintos com evento UPDATED.
Estrutura: contas, aplicações, workspaces, ambientes, microserviços e usuários.
Taxa de sucesso usa sucesso / (sucesso + falha); não inclui ausência de desfecho ou
timeout sem resultado real. Pacotes com timeout preserva ocorrência histórica,
inclusive quando posteriormente houve sucesso. O mock inclui CREATED de PACKAGE.

A legenda do gráfico diferencia Total de eventos auditados e Ações iniciadas por
usuários. Os eventos filhos e resultados técnicos aparecem somente no primeiro.
As ações continuam representadas por eventos de origem com ator e outcome NONE;
não são cliques nem navegação. As duas séries não são parcelas para somar.

## Ajuste aprovado do motor

Cinco indicadores de resultado: pacotes criados, executados, executados com sucesso,
executados com falha e taxa de sucesso. Pendentes e timeout não têm cards próprios:
timeout sem resultado real posterior entra em falha; sucesso real tardio prevalece.
Executados é sucesso + falha. Quando há vários desfechos do mesmo pacote no recorte,
considera-se o último encerrado pela identidade serviço/feature/recurso; sem desfecho
fica fora. A coorte continua sendo execuções iniciadas no período selecionado.

Complementos: tempo médio de execução e recursos processados. A média considera
início efetivo até desfecho de sucesso/falha, incluindo timeout. O Audit atual não
possui campo/evento dedicado ao início efetivo. Para demonstrar a definição visual,
AUDIT_DEMO_EXECUTION_STARTS contém horários fictícios separados do contrato de eventos.
Ao importar exportação real, não há fallback para o horário de solicitação: a média
fica indisponível. Não se implementou novo contrato ou regra no audit-service.

Recursos processados contam serviço/feature/recurso por agrupamento, com resultado
SUCCESS ou FAILURE em evento filho, excluindo o próprio recurso da raiz. Vários eventos
do mesmo recurso no mesmo agrupamento contam uma vez; execução em outro agrupamento
constitui outro processamento. O detalhamento por tipo substitui os números repetidos
da antiga seção Saúde das operações.

## Gráficos de ações por feature

Removida a seção Detalhamento das execuções e seu código de renderização. Mantidos
os cards de resultados e tempo médio do motor e o ranking de usuários.

Distribuição das ações: rosca com CREATED, UPDATED, DEACTIVATED e DELETED, por conta
e filtros do período. O denominador é a soma desses quatro tipos; exclui PACKAGE.
O percentual mede participação dos eventos destas ações, não estoque nem recursos
distintos. Uma chave criada, editada e removida pode contribuir em três categorias.
Outros eventos (publicação, promoção etc.) não entram nesse denominador.

Ações por feature: barras empilhadas com as mesmas quatro categorias e fonte,
agrupadas por serviço/feature. Quantidades e percentuais são recalculados, incluindo
estados vazios. Cada gráfico tem descrição acessível e legenda textual. O mock inclui
desativações e remoções para permitir explorar as quatro categorias.

### Indicadores de mudanças
- Mudanças com atividade: changeIdentifier distintos nos eventos filtrados por conta e período; usa o identificador da origem quando ausente no evento filho, respeitando a conta. Não mede mudanças criadas.
- Recursos processados por mudança: recursos distintos (serviço, feature e identificador do recurso) com resultado SUCCESS ou FAILURE e origem agrupadora, excluindo o próprio recurso raiz. Repetições, revisões e tentativas do mesmo recurso não aumentam a contagem na mesma mudança.
- Mudanças sem recursos processados no recorte permanecem visíveis com zero. Valores vazios ou ausentes não entram. Dados demonstrativos continuam fictícios.

Ações por feature: quatro barras horizontais separadas por feature (Criações, Atualizações, Desativações e Remoções), inclusive categorias com zero, com escala comum entre features e contagens visíveis.

### Atividade no período
Uma série visível por vez: ações iniciadas por usuários (padrão) ou total de eventos auditados. Mostra total do período e intervalo de maior atividade para a série escolhida, com uma barra e um valor por intervalo. A granularidade continua automática e os filtros são preservados. Gráfico com rolagem horizontal quando necessário.

### Organização da seção Mudanças
- Total de mudanças no período: identificadores distintos com atividade nos filtros selecionados.
- Mudanças por feature: mudanças distintas por serviço/feature, excluindo PACKAGE. A mesma mudança pode aparecer em várias barras; não somar para obter o total.
- Recursos processados por mudança: tabela com total de recursos distintos e detalhamento por serviço/feature. Eventos repetidos ou novas tentativas do mesmo recurso não aumentam o total por mudança. Mudanças sem processamento aparecem com zero.

### Layout e abas de features
Mudanças e Top 10 usuários ficam lado a lado em telas largas e empilhados no celular. Ações por feature ocupa toda a largura, com abas dinâmicas por feature dos dados filtrados. A aba selecionada é preservada enquanto existir no recorte. As abas suportam teclado (setas, Home e End) e exibem quatro barras; serviços diferentes da mesma feature continuam separados dentro da aba.

### Simplificação do dashboard de mudanças
A seção exibe somente Total de mudanças no período e Mudanças por feature. A tabela Recursos processados por mudança e seu cálculo foram removidos do dashboard; o detalhamento fica reservado à consulta de auditoria, sem implementar nova tela nesta alteração. Mudanças e Top 10 usuários continuam lado a lado, e Ações por feature permanece em largura total com abas.

### Organização dos gráficos e totalizadores
Totalizadores em abas Motor, Features e Estrutura (suporte a setas, Home e End). Logo abaixo, Ações dos usuários e Eventos auditados ficam visíveis simultaneamente lado a lado, cada um com total e maior atividade. Distribuição das ações e Ações por feature (preservando suas abas) ficam lado a lado acima de Movimentação por feature. Em telas pequenas os pares são empilhados. Todos os indicadores seguem os filtros globais.

### Pacotes cancelados
No resumo Motor, conta recursos PACKAGE distintos (serviço, feature e resourceIdentifier) com evento CANCELLED no período e filtros selecionados. Eventos repetidos do mesmo pacote não aumentam a contagem. O cancelamento não entra como execução, sucesso ou falha. CANCELLED é uma convenção demonstrativa adicionada ao catálogo do mock; não representa alteração do catálogo do backend. Na demonstração, o cancelamento ocorre antes da solicitação de execução.

### Indicadores de Estrutura
Mantém Aplicações criadas, Workspaces criados e Usuários ativos no período. Retira Contas criadas (redundante com Workspaces neste contexto), Ambientes observados e Microserviços observados. Adiciona Ambientes criados, contando eventos CREATED com featureCode ENVIRONMENT no período e filtros selecionados, sem inferir criação pela presença de environmentIdentifier. O mock contém eventos fictícios dessa feature.

### Abas por microserviço
Ações por feature usa uma aba para cada microserviço presente no recorte. Cada aba mostra todas as features desse serviço presentes nos eventos filtrados (exceto PACKAGE), com Criações, Atualizações, Desativações e Remoções, incluindo contagens zero. As quatro ações definem o total de cada gráfico; outros tipos de eventos não aumentam esse total. A seleção do serviço é preservada enquanto ele existir no recorte; filtros globais e navegação por teclado continuam funcionando.

### Publicações nos gráficos de ações
Distribuição das ações e Ações por feature passam a exibir cinco tipos: Criações (CREATED), Atualizações (UPDATED), Desativações (DEACTIVATED), Remoções (DELETED) e Publicações (PUBLISHED). Publicações conta apenas eventos PUBLISHED; solicitações, falhas e promoções não entram nessa categoria. O total e os percentuais da distribuição consideram as cinco ações, mantendo a exclusão de PACKAGE. Cada feature tem cinco barras, inclusive valores zero.

### Colunas agrupadas por feature
Ações por feature tem altura fixa: cinco colunas coloridas por feature, agrupadas no eixo horizontal, com abas por microserviço e rolagem horizontal interna quando necessário. Legenda com botões permite mostrar/ocultar séries; tooltip no mouse e no foco informa feature, ação e quantidade. Escala numérica comum às features do serviço selecionado, recalculada para as séries visíveis. Todas ocultas exibem orientação para reativar na legenda. Não muda as regras de contagem.

### Serviço com seletor de feature
Ações por feature ocupa a largura inteira. Abas selecionam o microserviço; select oferece Total do serviço (padrão) e suas features, com contagem das cinco ações em cada opção. O total agrega as features disponíveis nos filtros globais; ao trocar serviço volta ao total. Exibe cinco colunas por seleção, com valores visíveis e legenda interativa. Distribuição das ações fica ao lado de Total de ações, Recursos com ações (distintos) e Features com ações (distintas por serviço), calculados no recorte global e excluindo PACKAGE.

A legenda de ações agora é fixa, sem botões de ocultar séries. As cinco ações permanecem visíveis, inclusive as que têm quantidade zero.

Tooltip do gráfico renderizado diretamente no body, com posição fixa e camada acima dos painéis, fora do contêiner com rolagem. Abre no mouse, foco ou clique; respeita as bordas da tela e fecha com Escape, rolagem, redimensionamento ou clique fora.

### Simulador de economia — quantidade de itens editável

Selecionar uma feature da lista → informar quantidade de itens, valor da hora e minutos por item nos dois processos → visualizar seis indicadores e um gráfico. A lista mantém as features conhecidas do protótipo e acrescenta códigos disponíveis nos dados importados ou na resposta da API, sem duplicatas; PACKAGE é excluído. A seleção não é texto livre.

Quantidade é um inteiro informado pelo usuário (zero a um milhão), inicialmente 1. Não é obtida de revisões, publicações ou eventos e não muda ao alterar os filtros do dashboard. Quantidade e tempos são mantidos por feature somente durante a sessão; valor da hora é compartilhado. Horas = quantidade × minutos por item / 60; economia = diferença de horas × valor da hora. Redução usa custo manual como denominador e, sem base positiva, mostra traço. Custo/esforço adicional é exibido quando o portal fica mais caro.

A simulação funciona sem dados de auditoria, sem revisões por feature e sem conexão com a API, usando a lista conhecida. Filtrar ou trocar dados não substitui a quantidade informada. A API contribui somente com nomes/códigos de features disponíveis. Limpar dados restaura as premissas iniciais. Valores iniciais são exemplos editáveis; não inclui infraestrutura/manutenção nem comprova economia financeira real.

## Refinamento de consolidação e consultas

[Audit Insights — Consolidação diária, tabelas e consultas](../../docs/refinamento/05-auditoria/Audit%20Insights%20%E2%80%94%20Consolida%C3%A7%C3%A3o%20e%20consultas.md) descreve a proposta de processamento diário, DDL, carga, consultas, reprocessamento e passos restantes para integrar o dashboard ao backend. Scripts são propostas e não foram aplicados ao banco.

O link em “De onde vem cada indicador?” abre refinamento.html no próprio protótipo. O deploy copia o Markdown original e os cinco scripts SQL; o leitor local renderiza títulos, tabelas, listas e blocos de código, e abre SQL na mesma interface. Não depende de GitHub ou biblioteca externa em tempo de execução.

## Integração com a API do Audit Service

Abra **Conectar à API de auditoria** e informe o endereço HTTPS da API (sem `/api/v1`), o workspace autorizado e o token da sessão. Aplicação e ambiente são filtros opcionais, sujeitos à autorização do servidor. HTTP é aceito apenas para localhost. A integração consulta `GET /api/v1/workspaces/{workspace}/insights` e `/motor`, com datas inclusivas e os filtros selecionados. O endereço pode conter um prefixo de proxy.

O servidor precisa estar implantado com as migrations do Insights, histórico consolidado e autorização configurada. Preferir proxy de mesma origem; se a tela e a API estiverem em origens diferentes, o ambiente deve liberar explicitamente a origem e os headers canônicos. Não foi adicionada liberação global de CORS. O endereço do backend não é inferido a partir do GitHub Pages.

As duas respostas são tratadas juntas: falha de rede ou autorização limpa a visão anterior. Uma alteração de filtro cancela a requisição anterior, evitando que uma resposta atrasada substitua a atual. PARTIAL e STALE são identificados; NOT_PROCESSED não produz zeros. Dias ausentes mostram traço. A interface usa diretamente os agregados, sem fabricar eventos para reaproveitar o cálculo do mock. A taxa de sucesso já vem em percentual da API; duração de execução nula permanece indisponível.

Token e dados ficam em memória, sem localStorage, sessionStorage ou parâmetros de URL com credenciais. O token é enviado somente ao endereço explicitamente configurado; redirecionamentos são recusados. Desconectar cancela requisições e descarta credenciais. Demonstração e importação continuam disponíveis como fontes explícitas e desconectam o modo API. O Top 10 da API não oferece detalhe de eventos porque o contrato agregado não fornece essa lista. A trajetória da revisão permanece indisponível e economia continua sendo simulação com premissas informadas.

Validação local: testes de DOM com respostas do contrato verificaram headers, filtros, taxa de 8/12 = 66,7%, escape de atores, cobertura parcial/ausente, descarte da visão após 403 e troca explícita para demonstração. Esses testes não substituem a conexão com um ambiente implantado. Para concluir a entrega real, informar o destino da API, configurar origem/proxy e sessão, consolidar o histórico e comparar os números da tela com a reconciliação administrativa.

### Desenvolvimento local

O perfil `local` do Audit Service configura a porta **8082** por padrão (`SERVER_PORT` pode alterar). Esse endereço já aparece no formulário como sugestão, sem conexão automática. O perfil usa autorização MOCK e dependências locais; não fornece uma sessão produtiva nem prova o isolamento de produção. Use uma conta e uma sessão compatíveis com o autorizador do ambiente. Não aponte uma demonstração para bancos compartilhados sem preparar e autorizar o ambiente.

### Testes do cliente

Dentro desta pasta: `npm install` e `npm test`. JSDOM é dependência apenas de teste. O teste usa respostas simuladas do contrato HTTP, não dados reais nem credenciais. As bibliotecas de teste não são carregadas pela página.


## Outros eventos e ranking de contas

Distribuição e ações por feature incluem sete categorias mutuamente exclusivas: CREATED, UPDATED, DEACTIVATED, reativações (ACTIVATED/REACTIVATED), DELETED, PUBLISHED e Outros eventos (todos os demais códigos). Pacotes continuam excluídos desses dois gráficos. A movimentação por feature mantém todas as features e mostra as sete categorias, o total e recursos distintos. No modo API, Outros = events − soma das seis categorias principais; se faltar reactivated/activated, reativações e Outros ficam indisponíveis e a pizza não é calculada com uma fatia desconhecida.

O Top 10 contas compara todas as contas dos dados carregados, ignorando somente o seletor Conta e respeitando período/serviço/feature/ambiente. Conta todos os eventos, inclusive pacotes e eventos automáticos; usuários ativos continuam sendo atores distintos de ações iniciadas. Participação = total da conta / total de todas as contas do recorte, não somente Top 10. Desempate por identificador. Nomes só vêm dos rótulos explícitos de demonstração; importação mostra identificadores.

O ranking ainda não está no contrato administrativo da API: no modo API a tabela mostra indisponibilidade, sem inventar contas ou percentuais. O indicador de recursos com ações da API ainda considera as cinco ações principais, e é identificado assim na tela.


## Resumo por feature

A aba Features exibe uma linha por feature (identificada também pelo serviço), com sete cards fixos: Criadas, Atualizadas, Desativadas, Reativadas, Removidas, Publicadas e Outros eventos. Chaves, menus, itens de menu, toggles, rotas e regras têm linhas próprias. Features adicionais presentes nos eventos também aparecem; estrutura e pacotes permanecem nas suas abas. Em telas pequenas, a linha possui rolagem horizontal para manter os sete cards juntos.

Na demonstração/importação, reativações contam ACTIVATED ou REACTIVATED; o mock registra ACTIVATED após uma desativação. Na API, o card lê reactivated ou activated quando exposto; enquanto esse atributo não existir, mostra indisponibilidade, sem transformar ausência do campo em zero. Publicadas mantém a contagem PUBLISHED adotada pelo protótipo.


## Linhas da aba Estrutura

Workspaces, aplicações e ambientes mostram a mesma linha de sete categorias de Features. Outros eventos exclui as seis categorias principais, incluindo reativações; a soma das sete categorias é o total de eventos do recurso no recorte. A aba contém somente essas três features; a linha de usuários foi removida, sem criar outro agrupamento. O layout reutiliza o padrão visual de Features, com rolagem horizontal para manter os sete cards juntos em telas menores. As mesmas regras são aplicadas na demonstração/importação e no modo API.


## Motor: 12 indicadores, quatro por linha

O resumo do motor contém 12 cards em três linhas de quatro. Em telas pequenas, rolagem horizontal mantém quatro cards por linha. A média geral foi substituída por médias de sucesso e de falha (inclui timeout), somente com início efetivo conhecido. O mock fornece esses horários fictícios; importação sem início efetivo mostra traço.

Na demonstração/importação, pacotes executados mantêm o último desfecho válido por conta/serviço/feature/recurso entre as solicitações do período. Os dois novos indicadores de mudança usam exatamente esse conjunto: com identificador no início ou no desfecho (trim não vazio) e sem identificador; a soma coincide com executados. Usuários que executaram pacotes são atores distintos dos eventos iniciais desse conjunto, pela mesma regra do ranking de usuários: ator informado, origem nula e outcome NONE; AUDIT_RECONCILER é o ator técnico explicitamente excluído. Outros atores técnicos dependem de classificação na fonte.

No modo API, os novos campos opcionais do motor são averageSuccessfulExecutionMs, averageFailedExecutionMs, packagesWithChangeIdentifier, packagesWithoutChangeIdentifier e executingUsers. São expectativas futuras do cliente; o backend atual ainda não os expõe. Ausência aparece como traço, sem inferir médias segmentadas a partir da média geral nem confundir campos ausentes com zero.


## Seleção de Ações por feature

O painel possui somente o seletor de feature, incluindo Todas as features. As abas locais por microserviço foram retiradas. Uma feature presente em múltiplos serviços aparece uma vez no seletor e soma os eventos desses serviços no gráfico. O filtro geral de microserviço da página continua sendo respeitado. Distribuição e tabela de movimentação mantêm seus próprios recortes; o seletor local altera apenas o gráfico de ações.


## Padronização vigente das categorias

`event-categories.js` é a definição compartilhada por Features, Estrutura, distribuição, ações por feature, movimentação e ranking de contas. Ordem: Criações, Atualizações, Desativações, Reativações, Remoções, Publicações, Outros eventos. ACTIVATED e REACTIVATED são aliases da categoria Reativações; cada evento é contado uma vez. Solicitações, promoções, falhas, cancelamentos e tipos futuros continuam em Outros eventos. PUBLISHED é a categoria Publicações, como antes.

No modo API, `reactivated` (ou alias `activated`) ausente não significa zero. A contagem e o residual de Outros ficam nulos, com traço nas linhas/barras e indicação de distribuição incompleta, sem pizza enganosa. Com uma contagem explícita, a soma das sete categorias deve fechar com events. A contagem de recursos distintos da API segue parcial porque o backend ainda usa as cinco ações originais. Os recortes permanecem: distribuição/gráfico de ações excluem pacotes; tabela/ranking incluem pacotes. O Motor conserva seus 12 indicadores em linhas de quatro.

As descrições de cinco/seis categorias e quatro cards nas seções históricas anteriores registram iterações superadas por esta padronização.
