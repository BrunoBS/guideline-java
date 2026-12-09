# Audit Insights — Consolidação diária, consultas e implantação

> Refinamento proposto em 09/12/2026, baseado no protótipo Audit Insights e no schema local do Audit Service após V8. Os scripts deste documento **não foram aplicados no banco**. Não são migrations de produção nem implementação do scheduler/API. Para a visão analítica descrita aqui, eventos são a fonte; documentos antigos com operação/ciclo não devem ser usados para recriar essas entidades de negócio.

## 1. Objetivo

Preparar dados para o dashboard sem varrer o histórico inteiro de eventos em cada acesso, preservando os filtros e os distintos do período. A origem continua sendo `AUDIT_EVENT`, interpretada por `AUDIT_EVENT_TYPE.settings`. Snapshot e recurso excluído não são fontes necessárias para esses indicadores.

O dashboard atual é um protótipo estático: calcula sobre dados fictícios ou JSON importado. Criar tabelas **não conecta a tela automaticamente**: depois são necessários consolidação, consultas, endpoints e integração do frontend.

Referências: [protótipo e contrato](../../../prototypes/audit-dashboard/README.md), [Audit Insights publicado](https://brunobs.github.io/guideline-java/audit-dashboard/). Os campos físicos usados aqui foram conferidos nas migrations V1/V3/V5/V8 e no `EventRepository` local. Alterações futuras do schema exigem revisão destes scripts.

## 2. Frequência e granularidade

- Execução inicial: diária, por exemplo às 02:00 em `America/Sao_Paulo`, consolidando os dias completos anteriores. É uma proposta de configuração, não um agendamento criado.
- Granularidade armazenada: diária. A mesma base atende semana, quinzena, mês, bimestre, trimestre, semestre, ano e período personalizado.
- Dia corrente: não apresentar como consolidado no processamento diário. A API informa cobertura parcial/pendente quando a seleção incluir hoje.
- Atualização horária pode ser adotada depois para dados mais recentes, sem mudar o grão diário; nesse caso informar explicitamente que o dia está parcial.
- Começar reprocessando os últimos sete dias completos, **mais todas as partições marcadas como sujas**, independentemente da idade. Sete dias é configuração operacional, não limite para aceitar evento atrasado.
- Uma execução semanal isolada aumenta a defasagem e não elimina o trabalho de tratar atrasos. Não é a proposta inicial.

A data analítica é a data civil de `occurred_at` no fuso escolhido. Timestamps físicos e limites SQL são UTC. Calcular `[início UTC do dia, início UTC do próximo dia)` com `ZoneId`, nunca com `23:59:59` nem com deslocamento fixo presumido. Isso trata corretamente datas históricas com horário de verão.

## 3. Regras de contagem

| Indicador | Unidade e regra |
| --- | --- |
| Eventos auditados | Soma de eventos persistidos no período; reentrega idempotente não cria outro evento |
| Ações dos usuários | Origem nula, ator não vazio, outcome NONE, excluindo AUDIT_RECONCILER; não conta filhos |
| Usuários ativos | Atores distintos que satisfazem a regra de ações, em todo o período |
| Top 10 | Soma de ações por ator; ordenação por quantidade e desempate por identificador |
| Criações/atualizações/desativações/remoções/publicações | CREATED/UPDATED/DEACTIVATED/DELETED/PUBLISHED; não incluir solicitações ou falhas em publicações |
| Distribuição das ações | Cada categoria dividida pela soma das cinco categorias; exclui PACKAGE |
| Total de ações | Soma das cinco categorias no recorte, excluindo PACKAGE |
| Recursos com ações | Distintos por serviço + feature + recurso, entre as cinco categorias |
| Features com ações | Pares serviço + feature distintos, entre as cinco categorias |
| Recursos distintos alterados | Distintos por serviço + feature + recurso com UPDATED |
| Total de mudanças | changeIdentifier não vazio distinto; campo do evento prevalece, senão usa a origem da mesma conta |
| Mudanças por feature | Mudanças distintas por par serviço/feature, excluindo PACKAGE; não somar as barras para obter o total |
| Pacotes criados | Eventos CREATED de PACKAGE, como no protótipo; não confundir com estoque atual |
| Pacotes cancelados | Recursos PACKAGE distintos com CANCELLED no período; fora de execuções/falhas |
| Recursos processados | Recurso filho diferente do recurso da origem agrupadora, com SUCCESS ou FAILURE; distinto por origem + serviço + feature + recurso |
| Revisões publicadas | Distintos por serviço + feature + recurso + revisão em PUBLISHED ou PROMOTED; exclui PACKAGE e revisão ausente |

Ações medem fatos registrados, não necessariamente itens atuais ou produtividade. Outros atores técnicos, além de AUDIT_RECONCILER, precisam de classificação oficial antes de chamar a métrica de uso humano confiável. `CANCELLED` é convenção adicionada ao mock; oficializar catálogo e produtores. Validar os códigos reais de microserviço/feature no Workspace, em especial WORKSPACE, ENVIRONMENT e PACKAGE.

Identidade da revisão entre ambientes é uma premissa do modelo acordado: o mesmo número na mesma identidade de recurso deve representar a mesma revisão. Se produtores criarem números locais independentes, corrigir o contrato de identidade/linhagem antes de consolidar; SQL não resolve essa ambiguidade.

## 4. Por que não guardar apenas totais por dia

Eventos e ações são aditivos. Usuários, recursos, mudanças e revisões distintos não são: um usuário em três dias continua sendo um usuário no mês.

A proposta inicial usa **uma tabela diária com dimensões preservadas**, evitando quatro tabelas diárias redundantes. Ela retém ator, recurso, revisão e mudança, além de aplicação/ambiente para os filtros. A redução depende dos dados: quando cada evento tiver uma combinação única, haverá pouca compactação. Ainda há ganho de pré-classificação, retirada de mensagens/snapshots e consultas independentes das tabelas operacionais; medir volume real antes de prometer ganho de espaço ou latência.

Se as medições justificarem, adicionar posteriormente resumos mais compactos por tipo e projeções especializadas para distintos. Não duplicar todos esses modelos antes de medir.

## 5. Tabelas propostas

| Tabela | Grão/função |
| --- | --- |
| `AUDIT_INSIGHT_DAILY` | Dia + conta + dimensões completas. Guarda quantidade, primeiro e último horário da combinação |
| `AUDIT_INSIGHT_EXECUTION` | Uma origem agrupadora por conta. Resultado global conhecido, conflito, timeout e tempos disponíveis |
| `AUDIT_INSIGHT_DIRTY_DAY` | Uma partição conta/dia que precisa ser recalculada |
| `AUDIT_INSIGHT_RUN` | Uma execução do consolidador, status, versão do catálogo e diagnóstico |
| `AUDIT_INSIGHT_PARTITION` | Última consolidação bem-sucedida de cada conta/dia, inclusive dias com zero eventos |

Scripts: [01 — criação das tabelas](sql/audit-insights/01-create-tables.sql).

A projeção de execução não substitui eventos, não dirige o motor e não recria AUDIT_OPERATION de negócio. Pode ser apagada e reconstruída enquanto a fonte estiver disponível. A diária também é reconstruível, respeitada a retenção.

A chave SHA-256 usa `JSON_ARRAY` com valores nulos e dimensões ordenadas, sem concatenação ambígua nem sentinela que possa colidir com dado de negócio. O GROUP BY mantém as dimensões, além do hash. Uma colisão de hash causaria falha de chave, não deve ser ignorada. Manter a serialização e collation estáveis; mudança de algoritmo exige reconstrução. Não usar índice composto com todas as strings: ultrapassaria limites e trataria NULL de forma inadequada em unicidade.

Não há FK dessas projeções para eventos: o purge operacional não deve apagar dados analíticos inadvertidamente. Isso **não autoriza retenção indefinida** de atores e recursos: a política de retenção analítica deve ser definida explicitamente.

## 6. Ingestão e fila de partições sujas

Na mesma transação que persiste o evento novo, marcar a data analítica e conta:

```sql
INSERT INTO AUDIT_INSIGHT_DIRTY_DAY
    (activity_date, account_identifier, dirty_version, updated_at)
VALUES (:dia_local, :conta, 1, UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE
    dirty_version = dirty_version + 1,
    updated_at = UTC_TIMESTAMP(6);
```

Reentrega com o mesmo conteúdo não precisa criar nova marca. Conflito rejeitado não entra na projeção. Eventos gerados por timeout também seguem essa transação.

A marca pelo dia do evento não basta para todas as dependências:

- Resultado novo: atualizar a projeção da sua raiz, mesmo que a solicitação seja antiga.
- Origem/correção administrativa que altere contexto derivado: marcar os dias dos filhos afetados, além do dia da origem. Eventos são imutáveis; correções formais devem ter política própria.
- Alteração do catálogo que mude grouping/outcome/terminais: reconstruir todas as partições e execuções afetadas, ou executar backfill completo. Só processar ontem deixaria a classificação histórica divergente.
- Purge planejado: decidir se remove fatos da análise ou apenas da fonte operacional. Não deixar a consolidação adivinhar isso.

Para descoberta de raízes afetadas, a primeira versão pode recalcular todas as raízes da conta que teve partições sujas. Se ficar caro, adicionar fila técnica específica por conta/origem; nunca percorrer apenas as raízes criadas ontem.

Não usar `MAX(id)` como garantia exclusiva de completude: auto incremento pode ter gaps e commits fora de ordem. `created_at` com janela de sobreposição ajuda a auditar, mas também não substitui marca transacional ou reconciliação. Eventos antigos recém-chegados devem entrar no dia de `occurred_at`, não no dia de ingestão.

## 7. Fluxo do scheduler

1. Obter exclusão distribuída para o job; usar mecanismo já adotado no projeto, ou implementar lease no banco com expiração, renovação e dono. Lock em memória não protege múltiplas instâncias.
2. Registrar `AUDIT_INSIGHT_RUN` RUNNING, horário e hash do catálogo ordenado por code/settings.
3. Enumerar dias completos da janela recente, partições sujas antigas e dias faltantes no backfill. Criar marca para dias sem eventos também, para diferenciar zero de não processado. Contas consultáveis vêm da fonte autorizada de contas, sem inventar cadastro no Audit.
4. Para cada conta/dia, iniciar transação e bloquear sua linha suja com `SELECT ... FOR UPDATE` (ordem consistente). Processar uma partição de cada vez; evitar longas transações para todo o histórico.
5. Substituir a partição diária e atualizar seu metadado. Recalcular as execuções afetadas da conta, ou fazer esse passo em fase separada com status de completude próprio. Não anunciar motor atualizado antes dessa fase.
6. Excluir a marca suja na mesma transação após sucesso e commit. Se outro produtor tentar marcar durante o lock, ele aguarda e grava nova marca após o commit; o próximo job trata o evento. Validar esse cenário em teste concorrente.
7. Em falha, rollback da partição preserva dados antigos e a marca pendente. Registrar falha sem mensagens sensíveis. Partições já commitadas permanecem válidas; job não deve fingir atomicidade global.
8. Finalizar RUN como SUCCESS somente quando todas as fases planejadas terminarem. Em interrupção, lease expira e próxima execução reconcilia runs RUNNING abandonadas.

A ingestão e o scheduler devem usar ordem de locks consistente; prever retry limitado para deadlock. A marca e o fato precisam ser transacionais: não publicar mensagem separada como única garantia de reprocessamento.

A API consulta metadados e pendências. Se o período atravessar partições faltantes/sujas ou classificações de catálogo diferentes, informar resposta parcial/desatualizada; não apresentar números como completos. Para snapshot consistente entre cards na mesma resposta, usar leitura consistente em uma transação. Atualização atômica de todo o dataset por geração pode ser evolução posterior, se o produto exigir.

## 8. Reconstrução diária

[02 — substituição de conta/dia](sql/audit-insights/02-rebuild-day.sql) contém DELETE + INSERT agrupado e atualização de metadados. Executar dentro da transação descrita acima; não rodar o DELETE isoladamente.

Grão preserva aplicação, ambiente, ator, recurso, revisão, mudança resolvida, origem, tipo e classificação. Origem é consultada fora da janela do evento e sempre dentro da mesma conta. `event_count` é a soma materializada; consultas usam SUM(event_count), nunca COUNT(*) como quantidade de eventos.

Validar o catálogo antes: todos os tipos usados precisam existir e settings precisam ser coerentes. O JOIN não pode silenciosamente excluir tipos inválidos. Conferir contagem da fonte contra SUM(event_count) e falhar a partição em divergência.

## 9. Projeção de execução e resultados do motor

[03 — candidatos e resolução de execuções](sql/audit-insights/03-execution-candidates.sql) produz uma linha por origem. A aplicação faz UPSERT de todas as colunas por `(account_identifier, origin_event_identifier)`.

Regras:

- grouping é lido do catálogo, não inferido de origem vazia.
- Terminal global deve estar na lista eventTerminal da raiz e ter o mesmo serviço, feature e recurso da raiz. Sucesso de uma chave filha não finaliza o pacote inteiro.
- Um resultado real SUCCESS/FAILURE prevalece sobre TIMEOUT, mesmo que chegue depois.
- Mais de um terminal real distinto gera CONFLICT; não escolher arbitrariamente o último e esconder inconsistência.
- Sem resultado: NO_OUTCOME. Não entra como falha ou sucesso nem no denominador da taxa.
- Timeout entra nas falhas do resumo; sua existência também fica preservada em had_timeout.
- Tempo negativo é anomalia: duração nula e diagnóstico; não calcular média negativa.
- `requested_at` é a solicitação, não início efetivo. `request_to_outcome_ms` mede solicitação até desfecho.
- `started_at` e `execution_duration_ms` ficam NULL até existir contrato real de início. Não preencher com o horário da solicitação nem com os horários fictícios do protótipo.

O motor do dashboard seleciona solicitações iniciadas no período e seus resultados conhecidos na consolidação, inclusive posteriores. É uma **coorte de solicitações**, não resultados ocorridos exclusivamente na semana. Filtros de recurso/feature/ambiente podem selecionar a raiz por um filho correspondente, sem trocar o resultado global pelo resultado do filho.

Pacotes executados consolida o último resultado encerrado por identidade de pacote da coorte. Falha seguida de sucesso não desconta duas vezes. Empates têm desempate determinístico por origem. Taxa de sucesso = sucessos / executados; sem execução, indisponível. Pacotes criados/cancelados continuam usando o período dos próprios eventos.

[05 — consulta do motor](sql/audit-insights/05-motor-query.sql) explicita essa diferença de períodos e os filtros por origem/filhos.

## 10. Consultas da API sobre a agregação

[04 — consultas do dashboard](sql/audit-insights/04-dashboard-queries.sql) cobre:

1. Cards de criações e tabela Movimentação por feature.
2. Atividade diária de ações e eventos auditados.
3. Usuários ativos e Top 10.
4. Distribuição, Total de ações, Recursos com ações e Features com ações.
5. Recursos editados e mudanças.
6. Pacotes criados/cancelados e recursos processados por agrupamento.
7. Revisões publicadas para o simulador financeiro.

O script usa tabela temporária para compartilhar o recorte numa conexão. Na implementação, preferir CTE parametrizada repetida ou projections específicas se simplificar o repository. Se usar TEMPORARY com pool, DROP no finally e mesma conexão/transação; nunca criar tabela compartilhada por nome fixo para requisições diferentes.

A conta vem do contexto autorizado, não apenas do parâmetro enviado pelo navegador. Serviço, feature, aplicação e ambiente refinam esse escopo. Não permitir consulta sem conta por acidente. Uma visão administrativa multicontas precisa de autorização explícita e incluir a conta em todas as identidades/distintos.

### 10.1 Mapa de aditividade

| Métrica | Pode somar dias? | Consulta correta no período |
| --- | --- | --- |
| Eventos e ações | Sim | SUM(event_count) conforme condição |
| Usuários ativos | Não | COUNT(DISTINCT actor_identifier) em linhas de ação |
| Recursos distintos | Não | DISTINCT serviço, feature, recurso |
| Mudanças | Não | DISTINCT change_identifier |
| Revisões publicadas | Não | DISTINCT serviço, feature, recurso, revisão |
| Média de duração | Não diretamente | AVG de execuções ou soma de durações / quantidade medida |
| Taxa de sucesso | Não | Total de sucessos / total de executados do período |

Não somar médias diárias e dividir por dias; não fazer média simples de percentuais diários. Preservar numerador, denominador e amostra medida.

### 10.2 Contrato sugerido da API

Endpoints são proposta, sem implementação neste refinamento:

- `GET /insights/overview`: totalizadores, séries de atividade e cobertura.
- `GET /insights/actions`: distribuição, indicadores e matriz serviço/feature/tipo.
- `GET /insights/users`: usuários ativos e Top 10.
- `GET /insights/changes`: total e contagem por serviço/feature.
- `GET /insights/motor`: resultados de pacotes e amostras de duração.
- `GET /insights/revisions`: contagem de revisões elegíveis para a simulação.

Todas as respostas incluem início/fim, timezone, filtros efetivos, processedAt, coverageStart/End, estado de atualização e avisos de indisponibilidade. Retornar zero apenas quando há cobertura válida; duração sem fonte, percentual sem denominador e período não consolidado não devem virar zero silenciosamente.

## 11. Revisões, timeline e simulador financeiro

A contagem de revisões publicadas utiliza PUBLISHED ou PROMOTED por recurso/revisão no período, sem duplicar ambientes. Não exige que a criação da revisão tenha ocorrido no mesmo período: mede revisões que tiveram publicação/promoção nesse recorte.

No simulador, valor da hora, minutos manuais e minutos pelo portal são entradas do usuário. Calcular com decimal, arredondar moeda na apresentação e validar limites/valores negativos. Resultado:

```text
horas manuais = revisões × minutos manuais / 60
horas portal  = revisões × minutos portal / 60
custo manual = horas manuais × valor hora
custo portal = horas portal × valor hora
economia = custo manual − custo portal
redução = economia / custo manual × 100
```

Se o portal for mais caro, mostrar custo adicional e redução negativa. Base de custo manual zero: percentual indisponível. Não persistir o valor da hora globalmente por acidente; parametrização por conta com autorização pode ser funcionalidade futura. Hoje é experiência em memória do navegador.

A timeline Da criação à publicação continua **ilustrativa**. Para implementá-la faltam definição do início de cada revisão e indicação do destino final dinâmico. Primeiro CREATED do recurso não é necessariamente criação de todas as revisões posteriores. Último ambiente observado não é prova de destino final. Não adicionar uma tabela de revisão com duração inventada para preencher o gráfico.

Após fechar o contrato, uma projeção específica de revisão pode guardar início, publicação por ambiente e marco final. Revisões ainda em andamento ficam fora da média de concluídas; idade atual é outro indicador. Tempo decorrido entre ambientes não representa horas trabalhadas e não deve alimentar custo de mão de obra automaticamente.

## 12. Retenção, backfill e consistência

- Backfill inicial precisa percorrer todo o histórico necessário antes de liberar o dashboard como completo.
- Executar por conta/dia com limite de trabalho e retomada. Não fazer uma transação para anos de histórico.
- Reprocessamento da mesma fonte deve produzir o mesmo resultado, sem somar de novo.
- Fonte da partição deve estar disponível por inteiro. Se eventos já foram removidos, não substituir uma partição histórica consolidada por um subconjunto ou zero: restaurar arquivo autorizado ou marcar período não reconstruível.
- Membership de filhos e raízes usado nos filtros do motor precisa ser retido enquanto esse motor for consultável. Conservar só totais numéricos destruiria esses filtros.
- Não guardar uma única primeira publicação por revisão sem histórico de datas/ambientes: isso perderia a consulta de revisões com publicação em outros períodos. A diária preserva as ocorrências necessárias.
- Alteração da semântica do catálogo gera nova versão/hash e exige reprocessamento. Se o produto exigir semântica histórica por versão do evento, primeiro versionar esse contrato; o schema atual guarda referência ao catálogo vigente.
- Eventos e agregados precisam de política de retenção coordenada; agregação detalhada não é anonimização.

## 13. Índices e desempenho

As tabelas propostas incluem índices por conta/data, serviço/data e origem. A origem já possui índices de conta/período e origem no schema atual; conferir EXPLAIN com dados representativos antes de adicionar índices redundantes.

Para a marcação das datas dos filhos, usar a busca por `(account_identifier, origin_event_identifier)`. Processamento nunca deve varrer todas as contas sem necessidade. Priorizar filas antigas com limite por execução e impedir starvation do backfill.

O agrupamento diário retém dimensões de alta cardinalidade. Medir linhas da origem versus linhas agregadas, duração do job, consultas do dashboard, disco e custo de índice. Se cada combinação for única, considerar projeções de leitura mais especializadas, sem perder a consulta de distintos.

## 14. O que fazer depois de criar as tabelas

Criar as tabelas é apenas o primeiro passo. Ordem sugerida de implementação:

1. **Fechar os contratos pendentes:** códigos oficiais de feature/cancelamento, semântica de período do motor, atores técnicos e retenção. Timeline e início efetivo ficam indisponíveis até terem fonte real.
2. **Homologar SQL:** converter os scripts em migration numerada depois da versão real vigente; testar MySQL do projeto, collations, tipos, catálogo e chaves. Não executar estes exemplos manualmente em produção.
3. **Adicionar marcação transacional:** atualizar ingestão e geração de timeout para registrar partições sujas. Sem isso, atrasos antigos podem ficar invisíveis.
4. **Implementar consolidadores:** uma rotina de partição diária e uma projeção de execução, com repositories específicos e transações curtas. Evitar use cases/validadores duplicados para cada card.
5. **Implementar scheduler:** configuração de frequência, timezone, janela recente, lock distribuído, execução limitada e retries. Expor rotina administrativa autorizada para backfill e reparo por conta/período.
6. **Rodar backfill:** validar cobertura, comparar agregados com consultas diretas e corrigir divergências antes de ativar a leitura da projeção.
7. **Criar endpoints:** filtros autorizados, DTOs, dias zero, distincts corretos, metadados de cobertura e estados indisponíveis.
8. **Integrar frontend:** substituir mock/importação como fonte do produto real, preservar filtros/abas e enviar o valor da hora apenas se o desenho da API realmente exigir. O cálculo financeiro pode permanecer no frontend.
9. **Liberar gradualmente:** manter comparação amostral com origem, observar custo, atraso e falhas; controlar ativação da leitura analítica por configuração.
10. **Só depois otimizar:** cache por conta/filtros/versão de consolidação, resumos mais compactos ou atualização horária conforme necessidade medida.

Entregáveis que **não** estão feitos por este documento: migrations aplicadas, entidades/repositories de agregação, scheduler em execução, endpoints, coleta de tempo de trabalho no portal, início efetivo de execução, definição do ambiente final e integração real do dashboard.

## 15. Critérios de aceite e testes de implementação

- Reprocessar a mesma conta/dia duas vezes não altera totais nem duplica linhas.
- Falha entre DELETE e INSERT faz rollback e conserva a partição anterior.
- Evento chega hoje com occurred_at antigo: sua partição antiga é atualizada pela fila.
- Ingestão concorrente com job não perde marca nem causa double count; testar commit fora de ordem.
- Duas instâncias não processam a mesma partição simultaneamente; recuperação de lease/run abandonado é testada.
- Mesmo usuário/recurso/mudança/revisão em vários dias conta uma vez nos distintos do período.
- Mesma revisão em múltiplos ambientes conta uma vez na simulação, respeitando o filtro de ambiente.
- Raiz de outra conta nunca fornece mudança nem resultado; todas as consultas isolam conta.
- Filtro de feature filha encontra pacote raiz, mas seu terminal é o global do pacote.
- Timeout seguido de resultado real resolve para resultado real; dois resultados reais geram conflito.
- Duração efetiva ausente permanece indisponível, sem usar tempo de solicitação como substituto.
- Sem eventos e com cobertura concluída retorna zero; sem cobertura retorna aviso de incompletude.
- Alteração de catálogo força reconstrução das partições e remove execuções aposentadas.
- Soma diária de eventos coincide com fonte; quantidade de linhas do fato não é confundida com quantidade de eventos.
- Total do serviço coincide com soma das cinco ações das features filtradas; distribuição soma aproximadamente 100% quando houver ações.
- Custo com uma revisão, 60/10 minutos e R$100/h resulta em R$100 e R$16,67; economia R$83,33 após arredondamento de apresentação.
- Rebuild sobre fonte parcialmente purgada é impedido e não apaga histórico analítico válido.

## 16. Estado desta entrega

Este refinamento e os cinco arquivos SQL são material de implementação revisável. Foram conferidos os nomes usados contra o schema local e os links relativos. **SQL não executado nem homologado em MySQL nesta entrega**; transações, concorrência, EXPLAIN e integração continuam etapas obrigatórias da implementação.
