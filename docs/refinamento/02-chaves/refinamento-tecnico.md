# Refinamento técnico — Chaves

## 1. Estado deste documento

Este documento reorganiza a proposta registrada em modelo_dados_chaves_V1.md e corrige ambiguidades de redação. Ele não é uma confirmação de implementação. Regras que dependem de decisão estão em **Pontos em aberto** e não devem ser inferidas pelo agente.

O exemplo de Java da V1 menciona Spring Boot 3.x e Hibernate 6. Trate essas versões como contexto histórico, não como requisito de tecnologia vigente.

## 2. Objetivo e escopo

A feature administra chaves de configuração de uma aplicação e seus valores por ambiente. Uma chave representa a identidade lógica da configuração. O valor operacional pode variar entre ambientes.

A proposta inclui:

- criar e consultar chaves;
- validar nome, escopo e contrato de valor;
- manter um valor corrente por combinação de chave e ambiente;
- representar valores JSON de tipos diferentes;
- distribuir valores por Redis.

A proposta não define por completo endpoints, autorização, histórico de alterações, promoção entre ambientes, nem consistência transacional entre banco e cache.

## 3. Conceitos e modelo

### Chave

Identifica a configuração e contém conta, aplicação, tipo de configuração, nome e descrição. O nome segue a regra:

- formato: letras minúsculas, números, ponto e hífen;
- expressão: ^[a-z0-9]+([.-][a-z0-9]+)*$;
- unicidade: conta + aplicação + nome;
- imutabilidade: nome, conta e aplicação não podem ser alterados após a criação.

Exemplo: payment.retry-count.

### Valor por ambiente

Representa o valor corrente da chave em um ambiente. Contém referência à chave, ambiente, versão do schema, valor JSON, origem, status e datas de criação e atualização.

A restrição proposta UNIQUE(chave_id, ambiente_id) significa que existe no máximo um registro corrente por ambiente. O histórico de alterações deve ser definido em outro mecanismo; esta restrição, sozinha, não mantém histórico.

### Schema e catálogo

Toda chave deve ter um contrato de valor. A proposta admite schemas do catálogo global ou schemas customizados da conta. O catálogo de exemplos inclui booleano, texto não vazio, inteiro, número, URI, UUID, enum, array não vazio, objeto estruturado e schema permissivo.

A V1 não define o modelo completo das tabelas de schema, as regras de publicação/versionamento do catálogo ou a associação persistida entre a chave e o schema lógico.

## 4. Regras de negócio propostas

1. Rejeitar nome fora do formato definido.
2. Rejeitar chave duplicada no mesmo escopo de conta e aplicação.
3. Impedir alteração da identidade da chave depois da criação.
4. Manter isolados os valores e estados de cada ambiente.
5. Validar o valor recebido contra a versão de schema selecionada.
6. Rejeitar uma versão de schema que não pertença ao schema lógico autorizado para a chave.
7. Persistir o valor como JSON nativo no MySQL.
8. Retornar valores JSON com seu tipo original: texto, booleano, número, array, objeto ou valor nulo, caso seja permitido pela regra de negócio.

A regra 8 depende da decisão sobre JSON null. A coluna SQL NOT NULL não basta, por si só, para documentar se o valor JSON literal null é aceito.

## 5. Fluxo de escrita proposto

1. Receber a chave, o ambiente, a versão do schema e o valor.
2. Validar escopo, existência e autorização da chave e do ambiente.
3. Confirmar que a versão pertence ao schema associado à chave.
4. Validar o valor com o JSON Schema.
5. Em caso de erro, não persistir a alteração e retornar erro de validação compreensível.
6. Em caso de sucesso, gravar o valor corrente no banco dentro da transação.
7. Atualizar ou invalidar o cache segundo uma política ainda a definir.

O passo 7 não deve ser implementado como se fosse atômico com a transação do MySQL sem uma decisão explícita de consistência e recuperação.

## 6. Leitura e codificação do cache

A V1 propõe gravar texto no Redis sem aspas externas, e outros tipos como JSON serializado. Isso exige decodificação consciente do tipo: readTree sobre texto cru como Minha String não é JSON válido.

Comportamento coerente com a proposta:

- texto: armazenar texto cru e reconstruir um TextNode com o tipo conhecido pelo schema;
- booleano, número, array e objeto: armazenar JSON serializado e reconstruir com o parser JSON;
- valor nulo: só aceitar após decisão explícita e definir uma representação inequívoca;
- erro de parsing ou tipo incompatível: tratar como falha de cache e não devolver valor silenciosamente corrompido.

Não assumir que o cache contém informação suficiente para recuperar o tipo. A forma de obter o tipo e o comportamento em cache miss precisam ser decididos.

## 7. Persistência e contratos HTTP

A proposta de V1 usa MySQL com coluna JSON e representa o valor Java como JsonNode. O DTO HTTP também expõe um JsonNode para manter o tipo JSON na resposta.

O DDL e os exemplos Java históricos estão em modelo_dados_chaves_V1.md. Antes de reutilizá-los, conferir a decisão sobre a chave estrangeira lógica do schema e as versões tecnológicas vigentes.

## 8. Critérios de aceite propostos

- [ ] Nome válido aceita apenas letras minúsculas, números, ponto e hífen nos grupos definidos.
- [ ] Nome inválido retorna erro de validação sem persistir.
- [ ] Duplicidade de conta + aplicação + nome é rejeitada pelo banco e pela API.
- [ ] A identidade da chave não pode ser alterada após a criação.
- [ ] Cada chave pode ter valores independentes por ambiente.
- [ ] Uma versão de schema incompatível com o schema autorizado é rejeitada.
- [ ] Valor incompatível com JSON Schema é rejeitado sem alteração parcial no banco.
- [ ] Resposta HTTP preserva o tipo JSON original.
- [ ] Texto cru do Redis é reconstruído como texto sem tentar parseá-lo como JSON.
- [ ] Falha de cache não produz resposta com valor incorreto.
- [ ] O objetivo de latência é mensurável somente depois de definir percentil, escopo, carga e ambiente de medição.

## 9. Pontos em aberto antes da implementação

1. Associação do schema: a V1 exige schema por chave, mas a tabela CHAVE não contém schema_id. Definir se CHAVE armazena schema_id ou se a associação é feita por outra entidade.
2. Versionamento: definir se o schema_version_id do valor corrente pode mudar por ambiente, e como a promoção altera essa referência.
3. Histórico: confirmar se CHAVE_VALOR guarda apenas estado corrente e se o histórico completo fica no Audit Service.
4. Cache: definir tipo disponível na leitura, chave Redis, cache miss, atualização/invalidação, TTL e recuperação após falha.
5. Transação: definir como evitar cache desatualizado se a persistência no MySQL for concluída e a operação no Redis falhar.
6. Estados: definir valores válidos e transições de status, incluindo publicação, desativação e reativação.
7. Schema permissivo e null: decidir se JSON null é aceito e o que o schema permissivo permite.
8. Catálogo: definir propriedade, escopo global, nomes, versionamento e seed inicial dos schemas.
9. API: definir endpoints, campos obrigatórios, códigos de erro e autorização por conta, aplicação e ambiente.
10. Desempenho: substituir “abaixo de 5 ms” por um SLO com percentil, cenário cache hit/miss, volume, região e ambiente de teste.

## 10. Referências

- Proposta histórica: modelo_dados_chaves_V1.md
- Modelo de dados: diagramas/modelo-dados.mmd
- Escrita e cache: diagramas/fluxo-escrita-cache.mmd
- Protótipo de interface: prototipo/index.html
