# Fluxograma — Como obter melhores resultados

```mermaid
flowchart TD
  A["Escolher tarefa recorrente"] --> B["Separar exemplos e resultados conhecidos"]
  B --> C["Criar pedido com contexto"]
  C --> D["Executar a análise com IA"]
  D --> E["Comparar com a referência"]
  E --> F{"Resultado válido?"}
  F -->|Sim| G["Registrar condições e limites"]
  G --> H["Usar com revisão humana"]
  F -->|Não| I{"O problema pode ser corrigido com contexto ou dados?"}
  I -->|Sim| J["Ajustar o pedido ou obter os dados ausentes"]
  J --> C
  I -->|Não| K["Não delegar essa parte da tarefa"]
```
