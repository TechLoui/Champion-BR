# Champion Saúde Animal

Site institucional e vitrine de produtos da Champion, com carrinho integrado à Shopify, atendimento por IA, blog, formulários comerciais, área de downloads e painéis administrativos.

O frontend é estático, em HTML, CSS e JavaScript. O backend usa Node.js e Express. O domínio oficial é `https://champion.ind.br`, servido pela Hostinger. A API tem um serviço próprio no Railway. O Firebase fornece autenticação, dados do CMS, arquivos e sessões da conta Shopify.

## Instalação

```bash
git clone https://github.com/TechLoui/Champion-BR.git
cd Champion-BR
```

As verificações automáticas do projeto são definidas em `.github/workflows/ci.yml`.

## Estrutura

```text
Champion-BR/
├── frontend/                 Site público e interfaces administrativas
│   ├── index.html            Página inicial
│   ├── produtos.html         Catálogo
│   ├── produto.html          Template de produto e fallback por handle
│   ├── produtos/             Páginas estáticas de produtos para SEO
│   ├── checkout.html         Resumo e envio ao checkout Shopify
│   ├── cliente-conta.html    Acesso ao cadastro local/Firebase existente
│   ├── minha-conta.html      Perfil e consulta de pedidos
│   ├── admin.html            Administração geral
│   ├── painel-blog.html      Administração editorial
│   ├── css/                  Estilos compartilhados e de componentes
│   │   └── pages/            Estilos específicos de cada HTML
│   ├── js/                   Configurações, integrações, CMS e componentes
│   │   └── pages/            Scripts específicos de cada HTML
│   ├── assets/               Imagens, vídeo e materiais usados no site/CMS
│   └── .htaccess             Rotas, domínio canônico, cache e página 404
├── backend/                  API Express publicada no Railway
│   ├── server.js             Inicialização, CORS, limites e montagem de rotas
│   ├── routes/               Leads, chat, conta Shopify, Drive e downloads
│   ├── middleware/           Autorização administrativa
│   ├── lib/                  Serviços e regras reutilizáveis
│   ├── scripts/              Cadastro inicial de administrador autorizado
│   ├── test/                 Testes automatizados da API e regras de negócio
│   ├── .env.example          Modelo de configuração do servidor
│   └── railway.toml          Inicialização e healthcheck do Railway
├── functions/                Cloud Functions do Firebase Hosting alternativo
├── config/
│   └── firebase/             Regras do Firestore e Firebase Storage
├── docs/                     Guias operacionais de integrações e publicação
├── tools/                    Desenvolvimento local, verificações e pacotes
├── .github/                  CI e modelos de colaboração
└── firebase.json             Configuração de publicação Firebase
```

Os diretórios `frontend/` e `backend/` são usados pelas configurações de publicação. Os nomes dos arquivos públicos, rotas e coleções fazem parte da compatibilidade com o site existente.

`firebase.json` permanece na raiz para os comandos de publicação Firebase. As regras de acesso ficam em `config/firebase/`. As dependências Node são próprias de `backend/` e `functions/`; não há instalação npm na raiz.

## Funcionalidades e onde editar

| Área | Comportamento atual | Arquivos principais |
| --- | --- | --- |
| Página inicial | Campanhas de produtos, apresentações, depoimentos e atalhos comerciais | `frontend/index.html`, `js/home-difly.js`, `css/home-difly.css` |
| Navegação e carrinho | Menu, conta, carrinho persistido no navegador e componentes compartilhados | `frontend/js/main.js`, `frontend/css/styles.css` |
| Produtos | Catálogo Shopify, variantes, apresentações, disponibilidade e regras de exibição do CMS | `js/shopify-client.js`, `js/products-cms.js`, `js/product-data.js` |
| Checkout | Cria um carrinho Shopify e direciona o comprador para `checkoutUrl` | `js/pages/checkout.js`, `js/shopify-client.js` |
| Boletos | Consulta no portal financeiro, com acesso no topo, menu mobile e rodapé | `js/boletos.js`, `css/boletos.css` |
| Pedidos Shopify | Login Shopify, sessão no backend e pedidos do cliente autenticado | `backend/routes/conta.js`, `frontend/js/conta-shopify.js` |
| Cadastro existente | Login, perfil e dados de clientes do sistema local/Firebase | `js/customer-store.js`, `js/order-store.js`, `js/pages/cliente-conta.js`, `js/pages/minha-conta.js` |
| Atendimento por IA | Busca de produtos, orientação comercial e inclusão confirmada no carrinho | `frontend/js/chat-widget.js`, `backend/routes/chat.js`, `backend/lib/` |
| Formulários | Contato e leads, com gravação e notificação quando configuradas | `js/contact.js`, `js/lead-form.js`, `backend/routes/leads.js` |
| Blog | Artigos, modelos editoriais, imagens, rascunhos, publicação e prévia | `js/blog.js`, `js/blog-panel.js`, `js/blog-panel-model.js` |
| Administração | Catálogo, banners, clientes, pedidos locais, relatórios e configurações | `js/admin.js`, `js/admin-store.js`, `js/admin-customers.js`, `js/pages/admin-*.js` |
| Downloads | Publicações do Drive e entrega de arquivos pelo backend | `js/admin-downloads.js`, `js/downloads.js`, `backend/routes/admin-downloads.js`, `backend/routes/downloads.js` |
| Mapa da empresa | Visualizador da imagem do mapa, orientação e áudio | `frontend/js/mapa-empresa.js`, `frontend/assets/mapachamp/` |
| SEO | HTML indexável de produtos, metadados, sitemap e redirecionamentos | `tools/gerar-produtos.js`, `frontend/produtos/`, `frontend/.htaccess` |

Os caminhos abreviados `js/` e `css/` na tabela são relativos a `frontend/`.

Os scripts específicos das páginas ficam em `js/pages/` e seus estilos em `css/pages/`. O CSS do painel está dividido entre `admin.css` e `admin-panels.css`, com a regra do gradiente SVG definida no HTML.

## Rodar localmente

Requer Node.js 20 ou superior e npm. Execute na raiz do repositório.

```bash
npm --prefix backend ci
node tools/serve-frontend.cjs
```

O site abre em `http://127.0.0.1:5500`. O servidor local atende URLs como `/produtos`, `/checkout`, `/produtos/difly` e os nomes terminados em `.html`. Para outra porta, defina `FRONTEND_PORT` no terminal antes de iniciar.

Copie `backend/.env.example` para `backend/.env` e configure os serviços necessários. Em outro terminal, inicie a API.

```bash
npm --prefix backend run dev
```

A API responde em `http://localhost:3000`. Para iniciar sem observar alterações nos arquivos, use `npm --prefix backend start`.

As configurações públicas do frontend apontam para os serviços definidos no código. Servir os arquivos em localhost pode consultar catálogo e serviços de produção. Os testes automatizados usam mocks e dispensam chaves de produção.

Os endereços abaixo são os valores completos aceitos pelos módulos. Defina os overrides em um script antes de carregar seus consumidores, somente na cópia de desenvolvimento.

| Fluxo | Override local |
| --- | --- |
| Chat | `window.CHAMPION_CHAT_API = 'http://localhost:3000/api/chat'` |
| Formulários e conta Shopify | `window.CHAMPION_API_URL = 'http://localhost:3000/api/leads'` |
| Downloads administrativos | `window.CHAMPION_ADMIN_API = 'http://localhost:3000/api/admin'` |
| Downloads públicos | `window.CHAMPION_DOWNLOADS_API_ROOT = 'http://localhost:3000/api'` |

Em localhost, os downloads públicos já usam a API local por padrão. Esses overrides não trocam o projeto Firebase nem o catálogo Shopify; essas configurações continuam nos arquivos públicos de cada integração. O login Shopify também exige as credenciais e o callback do ambiente de teste.

A prévia editorial isolada fica em `http://127.0.0.1:5500/painel-blog.html?preview=1`, com dados no navegador.

A central de boletos utiliza `https://boletos.championpainel.com/`. Nos domínios Champion autorizados pelo portal, ela abre em uma janela sobre o site. Em localhost e outras origens, abre em nova aba. A consulta e a emissão são processadas pelo portal financeiro; o carrinho e o checkout continuam utilizando Shopify.

## Configuração

| Serviço | Frontend | Backend |
| --- | --- | --- |
| Firebase | Configuração web em `frontend/js/firebase-config.js` | `FIREBASE_SERVICE_ACCOUNT` ou `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` e `FIREBASE_PRIVATE_KEY` |
| Shopify Storefront | Domínio e token Storefront em `frontend/js/shopify-config.js` | `SHOPIFY_DOMAIN`, `SHOPIFY_STOREFRONT_TOKEN`, `SHOPIFY_API_VERSION` |
| Conta Shopify | Consulta à API com cookie de sessão | `SHOPIFY_SHOP_ID`, `SHOPIFY_CUSTOMER_CLIENT_ID`, `SHOPIFY_CUSTOMER_CLIENT_SECRET`, `BACKEND_URL`, `SITE_URL` e `ALLOWED_ORIGINS` |
| IA do chat | Endereço de `/api/chat` | `LLM_API_KEY`, com `LLM_BASE_URL` e `LLM_MODEL` opcionais |
| E-mail de leads | Endereço de `/api/leads` | `RESEND_API_KEY`, `FROM_EMAIL` e `NOTIFICATION_EMAIL` |
| Google Drive | Chamadas à API de downloads | `GOOGLE_DRIVE_ROOT_FOLDER_ID` e credencial de leitura do Drive |
| Métricas | Eventos em `js/meta-pixel.js` e `js/google-ads.js` | Os serviços deste backend atendem a loja e o CMS |

O token Storefront e a configuração web do Firebase são os valores utilizados pelo navegador. Credenciais administrativas, chave da IA, client secret Shopify e chaves privadas ficam no servidor. `backend/.env.example` contém nomes e exemplos de configuração.

### Dados persistidos

| Origem | Responsabilidade |
| --- | --- |
| Shopify | Catálogo, estoque, preços, checkout, pedidos e situação dos pagamentos |
| Firestore | Blog, banners, configurações, leads, autorização administrativa, publicações do Drive e sessões Shopify |
| Firebase Storage | Imagens e arquivos enviados pelos painéis |
| Google Drive | Arquivos originais selecionados para a área de downloads |
| Navegador | Carrinho, preferências, recuperação de edições e dados dos modos locais existentes |

As coleções `customers` e `orders` do sistema anterior continuam sendo usadas pelo cadastro e pelos relatórios administrativos existentes. Os pedidos Shopify são consultados pela Customer Account API. A consulta atual retorna identificador, número, data, pagamento, envio, total e itens.

## Rotas da API

Base pública configurada no frontend `https://champion-production-cab6.up.railway.app`.

| Método | Rota | Uso e autenticação |
| --- | --- | --- |
| `GET` | `/api/health` | Estado do servidor e diagnóstico de integrações |
| `POST` | `/api/leads` | Receber formulário comercial |
| `GET` | `/api/chat/health` | Configuração do atendimento |
| `POST` | `/api/chat` | Atendimento por IA e ferramentas do catálogo |
| `GET` | `/api/conta/login` | Iniciar autenticação Shopify |
| `GET` | `/api/conta/callback` | Receber autorização e criar sessão |
| `GET` | `/api/conta/eu` | Consultar sessão do cliente |
| `GET` | `/api/conta/pedidos` | Pedidos do cliente autenticado |
| `POST` | `/api/conta/sair` | Encerrar sessão Shopify |
| `GET` | `/api/admin/drive/status`, `/api/admin/drive/items` | Verificar e navegar no Drive com token Firebase administrativo |
| `GET`, `POST`, `PATCH`, `DELETE` | `/api/admin/downloads`, `/api/admin/download-categories` | Publicações e categorias, com variantes por ID |
| `GET` | `/api/downloads`, `/api/downloads/categories`, `/api/downloads/:id` | Materiais publicados |
| `GET` | `/api/downloads/:id/view`, `/api/downloads/:id/download`, `/api/downloads/:id/content` | Entrega de arquivos conforme permissões |

Os detalhes dos parâmetros estão em `backend/routes/`. CORS, limites e tratamento de falhas são aplicados por `backend/server.js`.

## Verificações

```bash
node tools/check-project.cjs
node tools/check-project.cjs --test
```

O primeiro comando confere sintaxe dos scripts, JSONs e caminhos locais de scripts, folhas de estilo e imports. Com `--test`, também executa os testes existentes do blog, autenticação, downloads, mapa e backend.

Os testes da API podem rodar separadamente com `npm --prefix backend test`. Os roteiros opcionais de navegador do chat ficam em `tools/qa-chat-*.cjs`, descritos no guia do agente.

Essa suíte valida a aplicação com serviços simulados. Login real, envio de e-mail, gravação no Firebase, acesso ao Drive e pagamento Shopify precisam de conferência autenticada no ambiente correspondente; não são comprovados apenas por um healthcheck com status 200.

### Gerar páginas de produtos

```bash
node tools/gerar-produtos.js --dry
node tools/gerar-produtos.js
```

O primeiro comando consulta o catálogo e relata a geração. O segundo atualiza os HTMLs de `frontend/produtos/` e o sitemap. Revise as diferenças antes de publicar.

## Publicação

- Hostinger recebe o conteúdo de `frontend/`, incluindo `.htaccess`. `tools/build-hostinger.ps1` gera um ZIP com os arquivos na raiz e confere seus hashes.
- Railway usa `backend/` como raiz, `node server.js` como inicialização e `/api/health` como healthcheck.
- Firebase Hosting é a alternativa configurada em `firebase.json`. A pasta `functions/` faz parte desse caminho de publicação.

Há páginas e materiais exclusivos no servidor Hostinger, como `/guias`. Atualize os arquivos preservando o conteúdo remoto que não consta neste repositório. O procedimento está em [docs/PRODUCAO.md](docs/PRODUCAO.md).

As regras em `config/firebase/` continuam necessárias ao CMS, aos clientes e aos arquivos enviados. A pasta `functions/` mantém o caminho alternativo de publicação Firebase, incluindo o sitemap dinâmico. Imagens e vídeos em `frontend/assets/` também podem ser usados por conteúdo salvo no CMS, mesmo sem referência literal nos HTMLs.

## Documentação

- [Produção e publicação](docs/PRODUCAO.md)
- [Shopify, carrinho e conta do cliente](docs/SHOPIFY-INTEGRACAO.md)
- [Administração geral e compatibilidade](docs/ADMIN.md)
- [Blog e Firebase](docs/FIREBASE-BLOG.md)
- [Google Drive e downloads](docs/GOOGLE-DRIVE-DOWNLOADS.md)
- [Agente de atendimento, testes e limites](docs/CHAT-AGENTE.md)

Os pontos de entrada são `backend/server.js`, `frontend/js/main.js`, `frontend/js/shopify-client.js` e os scripts de `frontend/js/pages/`. O guia de cada integração descreve as configurações e os dados utilizados.
