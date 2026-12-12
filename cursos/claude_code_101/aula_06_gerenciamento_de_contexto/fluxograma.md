# Fluxograma — Gerenciamento de contexto

```mermaid
flowchart TD
  N1["Perceber contexto extenso"]
  N2["Inspecionar a sessão"]
  N3["Registrar decisões e próximos passos"]
  N4["Compactar ou limpar"]
  N5["Retomar com contexto suficiente"]
  N1 --> N2
  N2 --> N3
  N3 --> N4
  N4 --> N5
```
