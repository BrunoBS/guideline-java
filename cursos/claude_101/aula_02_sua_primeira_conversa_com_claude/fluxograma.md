# Fluxograma — Sua primeira conversa com Claude

```mermaid
flowchart TD
 A["Definir objetivo, papel e público"] --> B["Fornecer contexto"]
 B --> C["Descrever a tarefa"]
 C --> D["Definir formato, tom e critérios"]
 D --> E{"Contexto externo é necessário?"}
 E -->|Sim| F["Anexar fonte ou habilitar conector autorizado"]
 E -->|Não| G["Enviar o prompt"]
 F --> G
 G --> H["Avaliar a resposta e conferir fatos"]
 H --> I{"Atende ao objetivo?"}
 I -->|Sim| J["Usar com julgamento humano"]
 I -->|Não| K["Dar feedback ou redirecionar"]
 K --> C
```
