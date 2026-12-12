# Fluxograma — Trabalhando com Skills

```mermaid
flowchart TD
 A["Identificar tarefa repetível"] --> B["Descrever etapas e critérios"]
 B --> C["Fornecer exemplos e referências"]
 C --> D["Pedir a Claude para gerar Skill"]
 D --> E["Revisar instruções e arquivos"]
 E --> F{"Fonte confiável e conteúdo seguro?"}
 F -->|Não| G["Não instalar; revisar origem"]
 F -->|Sim| H["Salvar e habilitar conforme o plano"]
 H --> I["Testar com tarefa conhecida"]
 I --> J["Revisar resultado e iterar"]
```
