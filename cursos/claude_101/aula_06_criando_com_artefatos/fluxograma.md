# Fluxograma — Criando com artefatos

```mermaid
flowchart TD
 A["Definir entrega e público"] --> B{"Precisa editar, reutilizar ou compartilhar?"}
 B -->|Não| C["Responder no chat ou criar arquivo"]
 B -->|Sim| D["Pedir Artifact com formato e critérios"]
 D --> E["Editar diretamente, comentar ou pedir ajuste"]
 E --> F["Conferir conteúdo e dados atuais"]
 F --> G{"Compartilhar?"}
 G -->|Sim| H["Definir acesso e permissão"]
 G -->|Não| I["Continuar editando ou exportar"]
 H --> I
```
