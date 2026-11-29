# Plataforma MFE — protótipo integrado

Este diretório organiza a experiência da plataforma e seus microfrontends de forma lógica:

- `index.html`: entrada global do protótipo. Simula a navegação Shell → conta → ambiente → aplicação → feature e carrega Chaves MFE no contexto selecionado.
- `workspace-mfe/`: projeto Angular do Workspace, preservado como MFE independente.
- `chaves-mfe/`: protótipo independente da feature Chaves, carregado pelo índice global dentro do fluxo da plataforma.

## Abrir a experiência integrada

Sirva a pasta `prototypes` por um servidor HTTP estático e abra `plataforma-mfe/index.html`. Por exemplo:

```bash
cd prototypes
python3 -m http.server 8000
```

Acesse `http://localhost:8000/plataforma-mfe/`. O fluxo integrado e o MFE de Chaves usam dados simulados no navegador.

## Abrir o Workspace MFE Angular

```bash
cd prototypes/plataforma-mfe/workspace-mfe
npm install
npm start
```

Acesse `http://localhost:4200`. Esse projeto Angular é executado separadamente do índice estático de integração.

## Limites da POC

A separação de diretórios valida os limites e a navegação entre MFEs, mas não configura Native Federation nem integração real com backend, autenticação, autorização, banco, cache, motor de promoção ou Audit Service. Os dados são demonstrativos e ficam em memória.
