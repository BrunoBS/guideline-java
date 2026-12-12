# Fluxograma — Conectando suas ferramentas

```mermaid
flowchart TD
 A["Identificar fonte necessária"] --> B["Escolher conector"]
 B --> C["Conferir autenticação e permissões"]
 C --> D{"Acesso autorizado e necessário?"}
 D -->|Não| E["Não conectar ou desconectar"]
 D -->|Sim| F["Pedir busca ou ação com escopo"]
 F --> G["Revisar fontes e resultado"]
 G --> H{"Houve alteração de dados?"}
 H -->|Sim| I["Validar a alteração antes de usar"]
 H -->|Não| J["Usar a resposta com verificação"]
```
