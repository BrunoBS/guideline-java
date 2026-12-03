# Refinamentos

> **Aviso de vigência (2026-10-20):** os refinamentos são propostas e registros de evolução. Não inferir implementação, versão de biblioteca ou endpoint atual a partir destes arquivos. Para código vigente consulte [Workspace Service](https://github.com/BrunoBS/account-service/blob/main/docs/IMPLEMENTATION-BASELINE.md) e [Platform Libraries](https://github.com/BrunoBS/platform-libraries/blob/main/docs/foundation/PLATFORM-LIBRARIES-MODULES.md).

Esta pasta organiza refinamentos funcionais e técnicos em sequência de desenvolvimento e preserva sua evolução.

## Sequência

1. [Schema](01-schema/)
2. [Chaves — pacote piloto com visualização e protótipo](02-chaves/)
3. [Rotas](03-rotas/)
4. [Menus](04-menus/)
5. [Auditoria](05-auditoria/)
6. [Compartilhamento](06-compartilhamento/)
7. [Lifecycle](07-lifecycle/)
8. [Transferência e cópia](08-transferencia-copia/)
9. [Messaging](09-messaging/)
10. [Resource reference](10-resource-reference/)
11. [Hierarquia de ambientes](11-environment/)
12. [Message Queue](12-message-queue/)
13. [Contratos e participantes do Shared](13-contratos-shared-participantes.md) e [especificação técnica do Shared](13-shared-especificacao-tecnica-draft.md)
14. [Configuration](14-configuration/)
15. [Segmentos e categorias](15-segmentos/)
16. [Platform Redis](16-platform-redis/)
17. [Notification](17-notification/)
18. [Micro frontends](18-micro-frontends/)
19. [Platform Object Storage](19-platform-object-storage/)
20. [Platform Scheduling](20-platform-scheduling/)
21. [Toggles — modelo inicial](21-toggles/)

## Refinamentos complementares

- [Ambiente, conta e aplicação](ambiente-conta-aplicacao.md)
- [Compactação](compactacao/)
- [Catálogo de códigos e serviços de runtime](foundation/)
- [Contexto de features da plataforma](platform/)

## Estrutura do piloto de Chaves

O pacote em [02-chaves](02-chaves/) preserva o refinamento histórico e inclui uma especificação técnica reorganizada, uma visualização HTML, fontes de diagramas e um protótipo de interface. A página HTML e o protótipo são materiais de revisão; confirme as decisões em aberto antes de implementar.

## Regra de versionamento

Preserve as versões anteriores de cada refinamento. Uma nova rodada deve criar nova versão e não sobrescrever a versão histórica.
