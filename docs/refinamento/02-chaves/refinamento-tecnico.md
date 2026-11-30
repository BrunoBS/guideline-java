# Refinamento técnico — Chaves

> **Complemento técnico da versão V2.** As regras de negócio, invariantes e
> modelo conceitual canônicos estão em
> [regras-negocio-modelo_V2.md](regras-negocio-modelo_V2.md).
> Este documento detalha contratos de persistência, validação, UI,
> auditoria e pontos de integração. O protótipo não é especificação de API.

## 1. Contexto técnico

- Banco transacional: MySQL 8.
- Persistência do valor: coluna nativa `JSON`.
- Contrato: JSON Schema versionado e armazenado separadamente do valor.
- Plataforma de execução vigente: Java 25 e Spring Boot 4.1.1, conforme o padrão Golden Platform.
- Cache: biblioteca `platform-redis`; formato e estratégia de atualização devem respeitar seu contrato vigente.
- Auditoria: outbox transacional, object storage e fila até o Audit Service, conforme o pipeline compartilhado.

A implementação deve verificar as versões e contratos dos repositórios e
bibliotecas vigentes antes de fixar dependências, nomes de classes ou
versões de API.

## 2. Contrato de tipos JSON

O valor HTTP e de domínio é um valor JSON sem envelope obrigatório:

| Tipo do schema | JSON de entrada | Representação de domínio |
|---|---|---|
| `integer` | `3` | `IntNode` / nó numérico inteiro |
| `boolean` | `true` | `BooleanNode` |
| `string` | `"Pagamento seguro"` | `TextNode` |
| `object` | `{"retry":{"maxAttempts":3}}` | `ObjectNode` |

A aplicação deve preservar o tipo sem transformar tudo em string. Em Java,
o contrato pode ser expresso como `JsonNode` no request, domínio, entidade
e resposta. O MySQL interpreta a representação JSON e guarda o valor com o
tipo correspondente; a definição do schema não deve ser copiada para a
coluna de valor.

A coluna deve ser `JSON NOT NULL`. O JSON literal `null` é permitido
somente se a versão do schema o autorizar e se houver decisão explícita de
produto; os schemas iniciais não incluem `null`.

## 3. Catálogo inicial de JSON Schemas

Cada item representa uma versão demonstrativa publicada no catálogo. As
restrições de tamanho e domínio podem ser evoluídas por novas versões, sem
alterar versões já referenciadas.

### Número inteiro

~~~json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Número inteiro",
  "type": "integer",
  "minimum": 0
}
~~~

### Booleano

~~~json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Booleano",
  "type": "boolean"
}
~~~

### Texto

~~~json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Texto",
  "type": "string",
  "maxLength": 80
}
~~~

### UUID

~~~json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "UUID",
  "type": "string",
  "format": "uuid",
  "maxLength": 36
}
~~~

### E-mail

~~~json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "E-mail",
  "type": "string",
  "format": "email",
  "maxLength": 254
}
~~~

### Política estruturada

~~~json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Política estruturada",
  "type": "object",
  "properties": {
    "retry": {
      "type": "object",
      "title": "Tentativas",
      "properties": {
        "maxAttempts": {
          "type": "integer",
          "title": "Máximo de tentativas",
          "minimum": 1
        },
        "delaySeconds": {
          "type": "integer",
          "title": "Intervalo (segundos)",
          "minimum": 0
        }
      },
      "required": ["maxAttempts", "delaySeconds"],
      "additionalProperties": false
    },
    "fallbackEnabled": {
      "type": "boolean",
      "title": "Fallback habilitado"
    },
    "message": {
      "type": "string",
      "title": "Mensagem",
      "maxLength": 120
    }
  },
  "required": ["retry", "fallbackEnabled", "message"],
  "additionalProperties": false
}
~~~

Os schemas escalares são válidos sem `properties`. O renderer gera um único
controle pelo `type`; para `object`, percorre `properties`, `required`
e restrições relevantes. Não se deve deduzir a forma do schema pelo tamanho
ou pelo conteúdo do valor.

## 4. Fluxo de criação e alteração

### 4.1 Criar chave

1. Validar conta, aplicação e ambiente no contexto autorizado.
2. Normalizar e validar o nome.
3. Verificar unicidade global por conta + aplicação + nome.
4. Resolver o schema do catálogo e sua versão; associar a identidade lógica do schema à chave.
5. Montar o editor dinâmico a partir do JSON Schema.
6. Converter o formulário em um `JsonNode`, ou fazer parse do JSON digitado.
7. Validar o nó contra a versão selecionada.
8. Na mesma unidade transacional, inserir CHAVE, CHAVE_VALOR e evento/outbox aplicável.
9. Confirmar a persistência e devolver o resultado com JSON tipado.

O valor inicial pertence ao ambiente selecionado. Não propagar criação
automaticamente para DEV, HML ou PROD.

### 4.2 Adicionar valor em outro ambiente

1. Resolver a chave global e confirmar que ainda não há valor para o ambiente.
2. Resolver uma versão ativa do mesmo schema lógico associado à chave.
3. Validar o valor e inserir CHAVE_VALOR para aquele ambiente.
4. Não alterar outros valores ambientais.

### 4.3 Editar valor

1. Buscar valor e `schema_version_id`.
2. Carregar a definição JSON Schema versionada.
3. Inicializar o formulário e a aba JSON com o mesmo `JsonNode`.
4. Em edição por JSON, fazer parse a cada alteração válida e validar o schema.
5. Em edição por formulário, reconstruir o `JsonNode` preservando booleano, inteiro, string e objeto.
6. Recusar a gravação quando houver erro de parse, tipo ou schema.
7. Atualizar JSON, revisão, timestamp e evento na transação.
8. Publicar a mudança para cache somente pelo mecanismo acordado após commit.

### 4.4 Renomear

O comando de renomeação é global, exige todos os valores ambientais
desativados, verifica unicidade do novo nome e persiste a alteração e
auditoria juntas. A interface mostra aviso de impacto global e solicita
confirmação antes de liberar o campo.

## 5. Editor JSON Schema / Formulário

A interface deve separar três documentos:

| Elemento | Conteúdo |
|---|---|
| Schema JSON | Contrato selecionado; botão **Visualizar esquema** abre sua definição. |
| Formulário | Campos editáveis ou somente leitura gerados pelo schema. |
| JSON do valor | Representação completa do valor; não inclui o schema como envelope. |

Comportamento obrigatório:

- Formulário e JSON editam o mesmo estado.
- JSON escalar é mostrado como literal JSON: `3`, `true` ou `"texto"`.
- JSON estruturado é mostrado como objeto completo com propriedades.
- JSON válido, mas incompatível com o schema, não preenche/salva como válido.
- JSON válido e compatível atualiza os controles do formulário.
- Formulário editado atualiza a representação JSON tipada.
- A visualização de valor é somente leitura e usa as abas Formulário e JSON.
- O grid usa link **Visualizar valor** em vez de truncar JSON ou escolher por quantidade de caracteres.
- A visualização do identificador técnico ocorre nos detalhes, não como coluna do grid.

O protótipo atual cobre `integer`, `boolean`, `string` (incluindo os formatos
UUID e e-mail) e `object` com propriedades, required, additionalProperties,
minimum, maxLength e os formatos `uuid` e `email`. Ele é
uma demonstração do fluxo, não prova compatibilidade universal com todos
os vocabulários e recursos do JSON Schema. Para produção, adotar validador
com suporte à versão de JSON Schema aprovada e documentar a compatibilidade
do renderer com os recursos permitidos pelo catálogo.

## 6. Persistência e consistência

### Tabelas conceituais

~~~text
CHAVE
  id, identifier, account_id, application_id,
  configuration_type_id, schema_id, name, description,
  created_at, updated_at

CHAVE_VALOR
  id, identifier, key_id, environment_id, schema_version_id,
  value JSON, status_id, origin_id, revision,
  created_at, updated_at

SCHEMA
  id, identifier, account_id nullable, code, name, lifecycle

SCHEMA_VERSION
  id, identifier, schema_id, version, json_schema JSON,
  lifecycle, created_at
~~~

Restrições mínimas:

~~~sql
UNIQUE (account_id, application_id, name)
UNIQUE (key_id, environment_id)
UNIQUE (schema_id, version)
~~~

As relações de conta, aplicação e ambiente pertencentes a outros serviços
são validadas usando seus contratos e views autorizados. Não criar FK
cross-service por conveniência.

### Unidade de trabalho

- A gravação do valor, revisão e evento de outbox relacionado deve compartilhar a transação local.
- Não afirmar atomicidade entre MySQL e Redis.
- Depois do commit, a atualização do cache segue o padrão de biblioteca e a política de recuperação escolhida.
- Em erro de gravação, manter valor e revisão anteriores.

## 7. Revisão, operação e auditoria

- Revisão é específica de chave + ambiente; cada alteração persistida a incrementa.
- A promoção leva o conteúdo elegível e revisão de origem para destino.
- A operação do motor agrupa eventos de feature e rollback.
- Eventos de início e conclusão da operação pertencem ao motor, não à Feature Chaves.
- O evento de feature identifica operação quando integrado à promoção/rollback.
- Snapshot é produzido para os eventos que precisam reconstrução histórica; não presumir snapshot para todos.
- Rollback restaura/exclui estado de negócio conforme a ação original e emite eventos de reversão; não remove fisicamente o histórico de auditoria.
- Estado atual de valor: ativo, inativo ou em quarentena; transições e ações devem ser registradas.
- Quarentena em todos os ambientes habilita remoção física pelo processo de retenção diário definido pelo ciclo de vida.

## 8. Cache Redis

A especificação anterior descrevia uma mistura de texto cru e JSON serializado
sem contrato suficiente para reconstruir os tipos em todas as leituras. Esta
V2 exige preservar o valor JSON tipado, mas não inventa a chave física ou o
fluxo de atualização.

Antes da implementação, fechar:

- chave lógica e namespace Redis do consumidor;
- se a cache mantém valor, schema/version, status e revisão juntos ou em entradas relacionadas;
- política de cache miss e fallback;
- TTL e invalidar/atualizar no fluxo de edição e promoção;
- recuperação após falha entre commit no MySQL e publicação no Redis;
- comportamento de conteúdo incompatível ou desserialização inválida.

A implementação deve usar a biblioteca Redis da plataforma, sem prefixação
manual duplicada e sem resposta com valor silenciosamente corrompido.

## 9. API e autorização

A API deve validar o contexto conta + aplicação + ambiente a partir das
identidades autorizadas e dos contratos existentes da plataforma. Os
endpoints, nomes de DTOs, idempotência, paginação, códigos HTTP e política
de autorização detalhada ainda precisam ser definidos no refinamento de
contratos da feature.

Requisitos do contrato:

- representar `value` como JSON, não como string contendo JSON;
- informar identidade/versão do schema necessária para validar o valor;
- preservar os tipos JSON na resposta;
- rejeitar nome duplicado e valor incompatível com erro estável e acionável;
- não expor conteúdo de valores fora do escopo autorizado.

## 10. Observabilidade e falhas

Registrar erros de validação sem incluir valores sensíveis em logs. Usar os
campos de contexto de observabilidade Golden (serviço, conta, aplicação,
ambiente, correlationId e usuário quando disponível). Eventos de falha
devem distinguir erro de parse, incompatibilidade de schema, conflito de
revisão e falha de persistência/cache.

O log não deve gravar o corpo completo do JSON, tokens ou segredos. Registrar
schema/version, identificador da chave e caminho de validação quando isso
não expuser dado sensível.

## 11. Critérios técnicos de aceite

- [ ] JSON escalar e objeto persistem em coluna JSON, preservando o tipo.
- [ ] As strings UUID e e-mail são validadas por formato antes de persistir.
- [ ] JSON Schema é mantido separado do valor e versionado.
- [ ] API e domínio usam representação JSON polimórfica sem coerção geral para string.
- [ ] Uma versão incompatível com o schema lógico da chave é rejeitada.
- [ ] Edição válida sincroniza formulário e JSON nos dois sentidos.
- [ ] Erro de parse/schema não grava nem avança revisão.
- [ ] Evento de outbox e valor gravam na mesma transação local.
- [ ] Promoção e rollback carregam o identificador da operação nos eventos da feature.
- [ ] Cache preserva tipos e tem política de recuperação explícita antes de produção.
- [ ] Logs e erros não expõem o conteúdo integral do valor.
- [ ] Compatibilidade do validador e subconjunto suportado pelo renderer estão documentados.

## 12. Pendências para o refinamento de implementação

1. Definir contrato HTTP, autorização e códigos de erro.
2. Fechar estratégia Redis, TTL e recuperação após inconsistência.
3. Fechar API administrativa de catálogo e publicação de versões do schema.
4. Fechar política de conflito de revisão no ambiente destino durante promoção.
5. Formalizar retenção e momento da remoção após quarentena.
6. Definir SLO de leitura/escrita com percentil, carga, cache hit/miss e ambiente.
7. Validar a versão exata da biblioteca JSON Schema para Java 25 / Spring Boot 4 antes de selecionar dependência.

## 13. Referências

- [Regras de negócio e modelo V2](regras-negocio-modelo_V2.md)
- [Apresentação HTML](visualizacao.html)
- [Diagrama de dados](diagramas/modelo-dados.mmd)
- [Fluxo de escrita e cache](diagramas/fluxo-escrita-cache.mmd)
- [Fluxo do editor de JSON Schema](diagramas/fluxo-editor-json-schema.mmd)
- [Protótipo atual](../../../prototypes/plataforma-mfe/chaves-mfe/index.html)
- [Histórico V1](modelo_dados_chaves_V1.md)
