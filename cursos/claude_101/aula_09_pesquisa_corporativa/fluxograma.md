# Fluxograma — Pesquisa corporativa

```mermaid
flowchart TD
 A["Definir pergunta e período"] --> B["Enterprise Search consulta fontes conectadas"]
 B --> C["Receber síntese com citações"]
 C --> D["Abrir e conferir as fontes relevantes"]
 D --> E{"As fontes sustentam a resposta?"}
 E -->|Sim| F["Usar a síntese com contexto"]
 E -->|Não| G["Refinar pergunta ou investigar divergência"]
 G --> B
```
