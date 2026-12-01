# Painel do Pânico e Contingência — regras e fluxos

> Documento para apresentação do protótipo. Descreve comportamento funcional combinado. O protótipo usa dados fictícios e estado local.

[Abrir protótipo](../../../prototypes/plataforma-mfe/painel-do-panico-mfe/index.html) · [Abrir documentação visual](../../../prototypes/plataforma-mfe/painel-do-panico-mfe/documentacao.html)

## Escopo

O Painel do Pânico aplica valores a um grupo de chaves existentes. A Contingência Individual aplica um valor a uma chave por vez. Nenhuma ação cria uma chave oficial. A criação e publicação oficial continuam no fluxo de Chaves.

Toda operação usa conta, aplicação e ambiente. O UUID identifica a chave; o nome é informativo. O usuário informa o valor exato esperado pela aplicação. Não há schema para determinar ou validar o valor.

## Painel do Pânico

- Um painel tem nome, descrição, identificador, revisão, estado de intervenção e uma ou mais configurações.
- Cada configuração referencia uma chave existente por UUID e guarda os valores exatos de ativação e desativação.
- Uma chave pertence a no máximo um painel no mesmo contexto. A reserva continua mesmo com a intervenção encerrada.
- Conflitos de criação ou edição identificam o nome do painel proprietário, quando o usuário tem autorização para ver esse dado.
- Edição compara a lista completa de chaves. Chaves mantidas ficam; removidas liberam a reserva; novas entram se estiverem livres. A alteração é aplicada por completo ou não é aplicada.
- A revisão detecta edições concorrentes. Revisão desatualizada cancela a alteração sem gravação parcial.
- Iniciar a intervenção abre o contexto e não altera o cache.
- Ativar publica valores de ativação de todas as chaves do painel. Desativar publica os valores de desativação e mantém a intervenção aberta.
- Encerrar remove somente os valores de pânico daquele painel. Valores oficiais e contingências individuais permanecem.
- Publicação oficial não remove valores de pânico.
- No detalhe e no menu da grade, mostrar Iniciar ou Encerrar conforme o estado, em qualquer filtro. O controle Liga/desliga só fica habilitado com intervenção aberta.
- Bloquear edição e exclusão enquanto a intervenção estiver aberta é proposta para validação.

## Contingência Individual

- O usuário escolhe conta, aplicação e ambiente e consulta as chaves disponíveis em cache nesse contexto.
- A Contingência altera uma chave existente por vez. O usuário confere nome, UUID e valor observado, informa o valor exato e confirma a publicação.
- A publicação altera somente a camada de contingência em cache. Não altera configuração oficial e não cria estado ativo persistente.
- Não há expiração automática definida.
- Registrar evento local e encaminhar auditoria de forma assíncrona. Histórico registra eventos; não representa estado ativo.
- Ao aplicar valor oficial válido para a mesma chave, o publicador atualiza o oficial e remove somente a contingência daquela chave de forma atômica.
- Essa publicação preserva o valor de pânico e as contingências de outras chaves.
- O usuário consulta histórico e decide se deve publicar a configuração oficial. O fluxo oficial não consulta o cache diretamente.

## Prioridade de resolução

A resolução usa presença do valor, não truthiness. false, zero, texto vazio e null podem ser valores presentes.

| Contingência | Pânico | Oficial | Valor efetivo |
|---|---|---|---|
| 300 | 200 | 100 | 300, Contingência |
| ausente | 200 | 100 | 200, Painel do Pânico |
| ausente | ausente | 100 | 100, oficial |
| ausente | ausente | ausente | sem valor |

Se uma publicação oficial remove a contingência e há pânico, o valor de pânico continua efetivo até encerrar a intervenção.

## Fluxo do usuário — Painel

~~~mermaid
flowchart TD
  A["Selecionar conta, aplicação e ambiente"] --> B["Criar painel"]
  B --> C["Informar nome e descrição"]
  C --> D["Selecionar chaves existentes por UUID"]
  D --> E["Informar valores de ativação e desativação"]
  E --> F{"Chaves livres e revisão válida?"}
  F -- "Não" --> G["Mostrar conflito e painel proprietário"]
  G --> D
  F -- "Sim" --> H["Salvar painel e reservas em conjunto"]
  H --> I["Painel criado; cache sem mudança"]
  I --> J["Iniciar intervenção"]
  J --> K["Intervenção aberta; cache sem mudança"]
  K --> L["Ativar painel"]
  L --> M["Publicar valores de ativação"]
  M --> N["Aplicação resolve valor efetivo"]
  N --> O["Desativar painel"]
  O --> P["Publicar valores de desativação; intervenção segue aberta"]
  P --> Q["Encerrar intervenção"]
  Q --> R["Remover somente valores de pânico do painel"]
  R --> S["Preservar oficial e contingência"]
~~~

### Estado por ação — Painel

| Etapa | Intervenção | Painel | Efeito em cache |
|---|---|---|---|
| Painel criado | Fechada | Desativado | Sem alteração |
| Iniciar intervenção | Aberta | Desativado | Sem alteração |
| Ativar painel | Aberta | Ativado | Publica valores de ativação |
| Desativar painel | Aberta | Desativado | Publica valores de desativação; mantém pânico |
| Encerrar intervenção | Fechada | Estado independente | Remove pânico do painel; preserva oficial e contingência |

**Ordem válida:** criar painel → iniciar intervenção → ativar/desativar → encerrar. Ativação exige intervenção aberta. Desativar e encerrar são ações diferentes.

## Fluxo do usuário — Contingência

~~~mermaid
flowchart TD
  A["Selecionar conta, aplicação e ambiente"] --> B["Consultar chaves disponíveis em cache"]
  B --> C["Escolher uma chave existente"]
  C --> D["Conferir UUID, nome e valor observado"]
  D --> E["Informar valor exato"]
  E --> F{"Confirmar?"}
  F -- "Cancelar" --> G["Descartar edição; cache sem mudança"]
  F -- "Confirmar" --> H["Publicar contingência desta chave"]
  H --> I["Resolver valor efetivo por prioridade"]
  H --> J["Registrar evento local"]
  J --> K["Encaminhar auditoria sem bloquear"]
  L["Publicador aplica oficial da mesma chave"] --> M["Atualizar oficial e remover só esta contingência"]
  M --> N["Preservar pânico e outras contingências"]
~~~

### Estado por ação — Contingência

| Etapa | Contingência | Valor efetivo |
|---|---|---|
| Antes da edição | Ausente | Pânico, se presente; senão oficial |
| Edição cancelada | Ausente | Sem alteração |
| Publicação confirmada | Presente para uma chave | Contingência, senão pânico, senão oficial |
| Oficial da mesma chave | Removida para essa chave | Pânico, se presente; senão novo oficial |
| Encerramento do painel | Sem mudança | Contingência, se presente; senão oficial |

## Gaps que permanecem

- Definir nomes, persistência e transições finais dos estados de intervenção e do painel.
- Validar se edição e exclusão ficam bloqueadas durante intervenção aberta.
- Definir limite de chaves por ação coletiva e como manter integridade acima desse limite.
- Definir idempotência, tentativas, retomada e reconciliação para falha parcial ou repetição.
- Evitar que publicação oficial antiga ou repetida remova uma contingência mais recente.
- Definir disponibilidade, persistência e comportamento após perda do cache. Não há decisão para restaurar intervenções automaticamente.
- Fechar contrato dos eventos, correlação, filtros, retenção, autorização e proteção de valores sensíveis.
- Definir consulta segura e eficiente para localizar chaves disponíveis em cache.
- A região emergencial é lógica e separada da oficial, com namespaces próprios para Painel e Contingência. A distribuição física pelos cinco grupos de resiliência segue pendente.
- Fechar permissões por contexto e ação, trilha de acesso, alertas e métricas.

## Exemplo completo de coexistência

1. Oficial vale 100.
2. Painel inicia intervenção: cache sem mudança.
3. Painel publica 200: efetivo 200.
4. Contingência publica 300: efetivo 300.
5. Publicador aplica oficial 400 e remove a contingência desta chave. Pânico 200 continua efetivo.
6. Encerrar intervenção remove pânico. Oficial 400 fica efetivo.
