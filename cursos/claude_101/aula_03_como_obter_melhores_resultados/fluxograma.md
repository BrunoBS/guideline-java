# Fluxograma — Como obter melhores resultados

```mermaid
flowchart TD
 A["Escolher tarefa recorrente"] --> B["Separar dados e resultado de referência"]
 B --> C["Escrever pedido com contexto"]
 C --> D["Executar a tarefa com IA"]
 D --> E["Comparar números, conclusões e omissões"]
 E --> F{"A saída é válida?"}
 F -->|Sim| G["Registrar condições e continuar revisando"]
 G --> H["Delegar somente o escopo validado"]
 F -->|Não| I{"Falta contexto ou dado recuperável?"}
 I -->|Contexto| J["Ajustar o pedido"]
 I -->|Dado| K["Obter o dado necessário"]
 J --> C
 K --> C
 I -->|Limitação persistente| L["Manter essa parte sob execução humana"]
```
