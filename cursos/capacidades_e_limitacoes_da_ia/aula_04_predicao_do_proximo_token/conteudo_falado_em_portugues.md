# Predição do próximo token

**Origem:** [Aula oficial na Claude Academy](https://academy.claude.com/courses/ai-capabilities-and-limitations/next-token-prediction)

## Introdução

A predição do próximo token é o mecanismo central de geração: com base no contexto, o modelo estima qual token deve vir a seguir e repete o processo até formar a resposta. Por isso, um modelo pode ser comparado a um sistema de autocomplete muito sofisticado, não a um mecanismo de busca que consulta automaticamente fontes.

Tarefas com padrões frequentes no treinamento tendem a ficar na zona de capacidade. Quando a tarefa exige informação rara, inédita ou muito específica, a resposta pode continuar soando convincente sem estar correta. Citações, números, nomes próprios e datas merecem verificação. Busca, geração estruturada e etapas de verificação podem reduzir esse risco.

## Ideia central

Modelos generativos escrevem prevendo tokens sucessivos. Esse mecanismo produz fluência em tarefas conhecidas, como resumir e reorganizar, mas também pode gerar conteúdo plausível e falso. Erros concentram-se em detalhes específicos, como nomes, datas, estatísticas, citações, URLs e falas atribuídas.

## Como aplicar

Use esta ideia para antecipar onde a tarefa pode falhar e escolha uma forma de reduzir esse risco. A responsabilidade de verificar o resultado continua com a pessoa que o utiliza.
