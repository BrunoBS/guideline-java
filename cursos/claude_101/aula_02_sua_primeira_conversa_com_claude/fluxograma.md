# Fluxograma — Sua primeira conversa com Claude

```mermaid
flowchart TD
  A["Definir objetivo e público"] --> B["Fornecer contexto"]
  B --> C["Descrever a tarefa"]
  C --> D["Definir formato e critérios"]
  D --> E["Anexar fontes ou habilitar ferramentas, se necessário"]
  E --> F["Ler e avaliar a resposta"]
  F --> G{"Atende ao objetivo?"}
  G -->|Sim| H["Conferir fatos e usar o resultado"]
  G -->|Não| I["Dar feedback específico"]
  I --> C
```
