# Fluxograma — Predição do próximo token

```mermaid
flowchart TD
  N1["Modelo recebe contexto"]
  N2["Prevê um token"]
  N3["Acrescenta token à sequência"]
  N4["Repete até concluir"]
  N5["Verifica fatos específicos"]
  N1 --> N2
  N2 --> N3
  N3 --> N4
  N4 --> N5
```
