# Administração da Champion

## Entradas

| Endereço | Área |
| --- | --- |
| `/login-admin` | Login do painel geral |
| `/admin` | Catálogo, banners, contatos, clientes, pedidos, relatórios, downloads e configurações |
| `/login-blog` | Login editorial |
| `/painel-blog` | Biblioteca de artigos, editor e configuração do blog |

## Autenticação

O acesso de produção utiliza Firebase Authentication e o documento `blogAdmins/{uid}` com `active: true`. As rotas administrativas da API verificam o token Firebase e essa autorização.

O cadastro inicial pode usar `backend/scripts/seed-admin.js`. O script grava no Firestore e requer uma conta de serviço autorizada e o UID de um usuário criado no Firebase Auth. O cabeçalho descreve seu uso.

O modo local existente usa o par de demonstração definido em `frontend/js/admin-auth.js` quando o Firebase está explicitamente sem configuração. Falhas de um serviço configurado precisam ser resolvidas nesse serviço. Downloads do Drive exigem autenticação Firebase real.

## Organização do painel geral

| Arquivo | Responsabilidade |
| --- | --- |
| `frontend/admin.html` | Estrutura, formulários, IDs e ordem de carregamento |
| `frontend/css/pages/admin.css` | Base visual e componentes |
| `frontend/css/pages/admin-panels.css` | Continuação dos estilos, painéis e responsividade |
| `frontend/js/pages/admin-shell.js` | Sessão, menu e navegação mobile |
| `frontend/js/pages/admin-dashboard.js` | Indicadores e gráficos |
| `frontend/js/pages/admin-reports.js` | Pedidos, clientes e relatórios existentes |
| `frontend/js/admin.js` | Catálogo, banners, contatos e configurações |
| `frontend/js/admin-store.js` | Persistência do CMS e visibilidade |
| `frontend/js/admin-customers.js` | Gestão de clientes |
| `frontend/js/admin-downloads.js` | Drive, categorias e publicações |

A regra do gradiente SVG permanece no HTML, entre as duas folhas, preservando a cascata e a referência ao ID local.

## Fontes de dados

Catálogo e checkout utilizam Shopify. O CMS complementa a exibição e a organização do conteúdo. Consulte `SHOPIFY-INTEGRACAO.md` antes de alterar esse fluxo.

Clientes, pedidos e relatórios existentes usam `customer-store.js` e `order-store.js`, com Firestore ou armazenamento local conforme a configuração. O dashboard inclui amostras de demonstração para cenários sem dados. Considere esses consumidores ao planejar uma conciliação completa com os pedidos Shopify.

O blog usa `blogPosts` e configurações próprias, descritas em `FIREBASE-BLOG.md`. Downloads usam publicações no Firestore e originais no Drive, descritos em `GOOGLE-DRIVE-DOWNLOADS.md`.

## Verificações

`node tools/check-project.cjs --test` na raiz executa os testes do blog, autenticação, contratos da interface de downloads, mapa e backend. A prévia editorial isolada abre em `/painel-blog.html?preview=1` quando o frontend é servido em localhost.
