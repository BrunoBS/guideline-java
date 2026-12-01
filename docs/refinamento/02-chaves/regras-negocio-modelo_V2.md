# Feature Chaves — Regras de negócio e Modelo

> **Versão V2 — consolidação das regras funcionais e do modelo da Feature Chaves.**
>
> Esta versão substitui conceitualmente as regras da V1. O arquivo
> `modelo_dados_chaves_V1.md` é preservado somente como histórico.
> A apresentação HTML e os diagramas resumem este documento; não definem
> regras independentes.

## 1. Objetivo

A Feature Chaves administra configurações nomeadas por conta e aplicação,
com valores isolados por ambiente. Cada valor tem um contrato JSON Schema
e é armazenado como um valor JSON tipado, seja escalar ou objeto.

A feature permite:

- criar e consultar a identidade global de uma chave;
- manter um valor corrente por ambiente;
- validar e editar valores por formulário gerado a partir de JSON Schema;
- inspecionar o valor e o schema JSON separadamente;
- promover configurações entre ambientes pelo motor de promoção;
- registrar revisão e eventos de auditoria do ciclo de vida da configuração.

## 2. Modelo conceitual

```text
ACCOUNT + APPLICATION
        │
        └── KEY (identidade global)
             ├── SCHEMA (contrato lógico da chave)
             │     └── SCHEMA_VERSION (JSON Schema versionado)
             └── KEY_VALUE (um por ambiente)
                    ├── ENVIRONMENT
                    ├── SCHEMA_VERSION
                    ├── valor JSON tipado
                    ├── revisão, status e origem
                    └── eventos de auditoria
```

A chave e o seu nome não se repetem por ambiente. O valor, status, revisão
e origem pertencem ao registro da chave naquele ambiente.

## 3. Escopos e responsabilidades

| Entidade | Escopo | Responsabilidade |
|---|---|---|
| `CHAVE` | Conta + Aplicação | Identidade lógica, nome, descrição, tipo de configuração e schema lógico associado. |
| `CHAVE_VALOR` | Chave + Ambiente | Valor JSON corrente, versão de schema, status, revisão e origem. |
| `SCHEMA` | Catálogo da plataforma ou conta | Identidade estável do contrato JSON Schema. |
| `SCHEMA_VERSION` | Schema | Definição JSON Schema imutável de uma versão. |
| `OPERATION` | Execução do motor | Agrupa a promoção ou o rollback de várias alterações de features. |
| Eventos de auditoria | Chave/valor/operação | Registram criação, alteração, publicação, desativação, reativação e quarentena. |

## 4. Regras de negócio

### 4.1 Identidade da chave

1. A identidade da chave é a combinação `conta + aplicação + nome`.
2. O nome é global entre os ambientes da mesma conta e aplicação.
3. O formato permitido é `^[a-z0-9]+([.-][a-z0-9]+)*$`.
4. Não se pode cadastrar duas chaves com a mesma identidade.
5. A descrição e o tipo de configuração também são dados globais da chave.
6. O identificador técnico não aparece no grid. Ele fica disponível na visualização de detalhes.
7. O nome só pode ser alterado quando todos os valores existentes estiverem desativados. A interface alerta que a mudança impacta todos os ambientes e pede confirmação.
8. Uma alteração global do nome deve ser auditada com nome anterior e novo nome.

### 4.2 Valores por ambiente

1. Uma chave pode ter no máximo um valor corrente por ambiente:
   `UNIQUE(chave_id, ambiente_id)`.
2. A criação da chave cria seu primeiro valor no ambiente selecionado. A identidade passa a ser global, mas nenhum valor é copiado automaticamente para os demais ambientes.
3. A criação de valor em outro ambiente associa somente aquele ambiente à chave existente.
4. DEV, HML e PROD mantêm status, valor e revisão próprios.
5. Alterações em um ambiente não alteram os valores dos outros ambientes.
6. Um ambiente sem valor associado é exibido como ausente; a ausência não equivale a valor vazio, falso ou zero.
7. A edição do valor não altera o nome global da chave, salvo pelo fluxo específico e condicionado de renomeação.

### 4.3 Schemas e formatos

Toda definição de formato é um **JSON Schema**, inclusive para valores simples. Para o catálogo inicial do refinamento, os seis formatos são:

| Formato | JSON Schema base | Exemplo de valor JSON |
|---|---|---|
| Número inteiro | `{"type":"integer"}` | `3` |
| Booleano | `{"type":"boolean"}` | `true` |
| Texto | `{"type":"string"}` | `"Pagamento seguro"` |
| UUID | `{"type":"string","format":"uuid"}` | `"f81d4fae-7dec-11d0-a765-00a0c91e6bf6"` |
| E-mail | `{"type":"string","format":"email"}` | `"bruno@example.com"` |
| Política estruturada | `{"type":"object","properties":{...}}` | `{"retry":{"maxAttempts":3},"fallbackEnabled":true}` |

1. `CHAVE` referencia uma identidade lógica de schema; cada valor ambiental referencia uma versão desse schema.
2. Uma versão de schema pertence ao schema lógico associado à chave. A promoção pode levar a uma versão mais recente do mesmo schema lógico.
3. O seletor escolhe um schema do catálogo autorizado para a chave. A ação **Visualizar esquema** mostra a definição JSON Schema selecionada.
4. O schema é metadado do contrato. Ele não é embutido dentro do valor salvo.
5. Schemas escalares usam `type` sem `properties`. O formulário mostra um campo simples para integer, boolean e string.
6. Schemas do tipo object descrevem os campos em `properties`; o formulário é construído recursivamente a partir dessas propriedades e restrições.
7. Os seis schemas iniciais usam type e, para UUID/e-mail, format. A validação do protótipo confere o formato informado; e-mail é verificado sintaticamente, sem consultar existência ou entrega. A criação de schemas arbitrários pelo usuário não faz parte deste escopo.

### 4.4 Formulário, JSON e visualização

1. O grid não tenta encaixar conteúdo grande na célula do valor. A coluna **Valor no ambiente** apresenta sempre a ação **Visualizar valor** quando existe valor associado.
2. A visualização abre um modal somente leitura com as abas **Formulário** e **JSON**.
3. O formulário é gerado pelo JSON Schema do valor e apresenta campos simples ou estruturados conforme `type` e `properties`.
4. A aba JSON exibe o valor JSON completo: escalar como `3`, `true` ou `"texto"`; objeto como documento JSON com suas propriedades.
5. Na criação e edição, as abas **Formulário** e **JSON** editam o mesmo valor.
6. Ao inserir ou alterar JSON, a aplicação faz o parse e valida o resultado contra o schema selecionado.
7. JSON válido e compatível atualiza o formulário, que fica preenchido com os dados interpretados.
8. JSON inválido ou incompatível mostra o erro e não pode ser salvo.
9. Ao editar o formulário, a aba JSON reflete a representação JSON tipada equivalente.
10. Os formatos UUID e e-mail validam a sintaxe da string; não confirmam a existência de um UUID em outro sistema nem a entrega do e-mail.
11. Não se infere schema pelo comprimento do valor nem pelo conteúdo digitado; o schema selecionado é a fonte do tipo e das regras.

### 4.5 Tipagem e persistência

1. `CHAVE_VALOR.valor` usa o tipo nativo `JSON` do MySQL.
2. A coluna recebe um valor JSON, não a definição de schema. Valores JSON podem ser escalares ou compostos:
   - inteiro `3`;
   - booleano `true`;
   - texto `"Pagamento seguro"`;
   - objeto `{"retry":{"maxAttempts":3}}`.
3. A representação enviada pela aplicação é serializada em JSON e interpretada pelo banco; isso não converte todos os tipos em texto.
4. O schema e sua versão ficam armazenados separadamente em `SCHEMA` e `SCHEMA_VERSION`.
5. O valor JSON `null` só é aceito se o schema da versão permitir explicitamente. Os seis schemas iniciais não permitem null.
6. A validação do schema ocorre antes da persistência. Falha de parse ou validação não altera o valor corrente.

### 4.6 Status, revisão e remoção

1. O status é próprio de cada valor ambiental, com estados de negócio ativo, inativo e quarentena.
2. Publicação é uma ação do motor de promoção e gera evento; não deve ser tratada como cópia manual do valor pela tela de Chaves.
3. Criação, edição, publicação, desativação, reativação e entrada em quarentena são auditáveis.
4. A revisão pertence à combinação chave + ambiente. A criação inicia a revisão; cada alteração persistida incrementa a revisão desse ambiente.
5. Promoção replica o conteúdo e a revisão de origem na configuração de destino, preservando o rastreio da operação.
6. Uma chave em quarentena em todos os ambientes pode ser removida fisicamente pelo processo agendado de retenção. A remoção não ocorre quando ainda há ambiente fora de quarentena.
7. Não existe um estado de “ciclo” separado para o valor; revisão, status ambiental e eventos representam seu histórico.

### 4.7 Promoção e auditoria

1. A promoção é solicitada ao motor de promoção, que agrupa alterações de várias features numa `OPERATION`.
2. A execução segue o fluxo tudo ou nada definido para o motor. Em falha, alterações anteriores da operação são revertidas conforme a estratégia Saga.
3. Os eventos das features carregam o identificador da operação quando fazem parte de promoção ou rollback.
4. Os eventos de início e conclusão do motor não pertencem a uma feature específica.
5. O serviço de auditoria registra os eventos e snapshots aplicáveis pelo pipeline de outbox. Nem todo evento exige snapshot.
6. Eventos de auditoria não são apagados para simular rollback. O rollback é representado por eventos próprios e pela restauração do estado anterior.

## 5. Modelo de dados

### 5.1 CHAVE

Campos conceituais:

- identificador público e chave primária interna;
- `conta_id`, `aplicacao_id`, `tipo_configuracao_id`;
- `schema_id` do contrato lógico;
- `nome`, `descricao`;
- datas de criação e atualização.

Restrições:

```text
UNIQUE(conta_id, aplicacao_id, nome)
nome conforme ^[a-z0-9]+([.-][a-z0-9]+)*$
```

### 5.2 CHAVE_VALOR

Campos conceituais:

- identificador público e chave primária interna;
- `chave_id`, `ambiente_id`, `schema_version_id`;
- `valor JSON NOT NULL`;
- `status_id`, `origem_id`, `revision`;
- datas de criação e atualização.

Restrições e invariantes:

```text
UNIQUE(chave_id, ambiente_id)
schema_version.schema_id = chave.schema_id
valor válido segundo schema_version.json_schema
```

A associação entre serviços distintos (conta, aplicação, ambiente, schema) é validada pela aplicação e pelos recursos locais de consulta; não se presume chave estrangeira física entre bancos de serviços.

### 5.3 SCHEMA e SCHEMA_VERSION

`SCHEMA` identifica o contrato. `SCHEMA_VERSION` contém número da versão,
documento `json_schema` e ciclo de vida. Uma versão publicada é imutável;
uma mudança estrutural gera nova versão em vez de sobrescrever o contrato
usado por valores existentes.

## 6. Fluxos principais

### Criar chave e valor

1. Validar contexto de conta, aplicação e ambiente.
2. Validar nome e unicidade no escopo global.
3. Selecionar tipo de configuração e schema do catálogo.
4. Exibir o schema pelo botão **Visualizar esquema**, se necessário.
5. Renderizar o formulário a partir do schema.
6. Validar o valor, persistir a chave e o valor ambiental na mesma unidade de trabalho.
7. Iniciar revisão e registrar o evento de criação.

### Criar valor em outro ambiente

1. Localizar a chave pela identidade global.
2. Confirmar que não existe valor corrente para o par chave + ambiente.
3. Usar o schema lógico da chave e a versão aprovada para o ambiente.
4. Validar e persistir somente o valor desse ambiente.
5. Registrar revisão e evento, sem alterar os demais ambientes.

### Editar valor

1. Carregar a versão do JSON Schema associada ao valor.
2. Renderizar o formulário e a representação JSON a partir do mesmo valor.
3. Aceitar alterações em qualquer aba.
4. Validar parse, tipo, propriedades obrigatórias e restrições do schema.
5. Em sucesso, gravar JSON, atualizar revisão e registrar evento.
6. Em falha, preservar o estado anterior.

### Promover

1. O motor valida a revisão de origem/destino e cria uma operação.
2. Copia a configuração elegível para o ambiente de destino com a versão de schema.
3. A feature registra eventos vinculados à operação.
4. Falha em qualquer etapa aciona o rollback das alterações já aplicadas.
5. O histórico conserva os eventos da tentativa e da reversão.

## 7. Regras de leitura e cache

A persistência em MySQL como JSON e a validação contratual estão definidas.
A representação, chave Redis, política de atualização/invalidação, TTL,
cache miss e recuperação após falha precisam seguir o contrato vigente da
biblioteca Redis e do consumidor. Este refinamento não inventa uma
serialização alternativa de string crua para booleanos, números ou objetos.

Invariantes para qualquer projeção de cache:

- preservar o tipo JSON do valor;
- não devolver cache inválido ou incompatível com o schema;
- atualizar ou invalidar apenas após persistência confirmada;
- explicitar a estratégia de recuperação quando a persistência no banco e a atualização do Redis divergirem.

## 8. Critérios de aceite

- [ ] Unicidade por conta + aplicação + nome e validação do formato.
- [ ] Nome global só pode ser alterado quando todos os valores estão desativados, com aviso e auditoria.
- [ ] Criação no ambiente selecionado não cria valores nos demais ambientes.
- [ ] Um valor corrente por chave + ambiente.
- [ ] Cada valor referencia versão compatível com o schema lógico da chave.
- [ ] Os quatro schemas do catálogo são documentos JSON Schema.
- [ ] O formulário é gerado por `type` e `properties`, sem inferência por tamanho do valor.
- [ ] **Visualizar esquema** mostra o schema JSON; **Visualizar valor** mostra formulário e JSON.
- [ ] JSON escalar mantém número, booleano ou string; objeto mantém propriedades e tipos.
- [ ] JSON inválido ou fora do schema não é persistido.
- [ ] UUID e e-mail passam somente quando respeitam o formato textual esperado.
- [ ] A edição em formulário e JSON mantém sincronização bidirecional.
- [ ] Revisão/status de um ambiente não altera outro ambiente.
- [ ] Promoção e rollback são agrupados por operação e auditados.
- [ ] Quarentena em todos os ambientes habilita a remoção física pelo processo de retenção.

## 9. Decisões técnicas que ainda precisam de contrato

Estes pontos não são redefinidos pelo protótipo e devem ser confirmados no
refinamento de implementação:

1. Endpoints, DTOs, autorização e códigos HTTP.
2. Estratégia exata de publicação/atualização de Redis, TTL e recuperação.
3. Nome físico/codificação da chave Redis consumida pelos clientes.
4. Política de expiração e retenção antes da remoção física após quarentena.
5. Resolução de conflito quando uma revisão de destino mudou depois da criação do pacote.
6. SLO e cenário de medição de latência.
7. Seeds e processo administrativo de publicação das quatro versões iniciais do catálogo.

## 10. Referências

- [Apresentação do refinamento](visualizacao.html)
- [Refinamento técnico complementar](refinamento-tecnico.md)
- [Modelo de dados](diagramas/modelo-dados.mmd)
- [Fluxo de escrita e cache](diagramas/fluxo-escrita-cache.mmd)
- [Fluxo do editor Schema/Formulário/JSON](diagramas/fluxo-editor-json-schema.mmd)
- [Protótipo atual de Chaves](../../../prototypes/plataforma-mfe/chaves-mfe/index.html)
- [Modelo histórico V1](modelo_dados_chaves_V1.md)

