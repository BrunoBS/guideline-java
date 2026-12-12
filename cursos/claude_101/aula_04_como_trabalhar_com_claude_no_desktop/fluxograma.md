# Fluxograma — Como trabalhar com Claude no desktop

```mermaid
flowchart TD
 A["Identificar o resultado necessário"] --> B{"O próximo passo depende da conversa?"}
 B -->|Sim| C["Trabalhar por turnos"]
 B -->|Não| D{"A tarefa exige alterar ou executar código?"}
 D -->|Sim| E["Usar Claude Code e revisar o diff"]
 D -->|Não| F{"Há várias etapas, fontes ou entrega agendada?"}
 F -->|Sim| G["Delegar, revisar plano e resultado"]
 F -->|Não| C
 C --> H["Conferir fatos e ajustar a próxima etapa"]
 E --> I["Validar alterações e comandos"]
 G --> J["Verificar entrega e ações realizadas"]
```
