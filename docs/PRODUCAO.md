# Publicação e operação

## Frontend oficial na Hostinger

O domínio `https://champion.ind.br` serve os arquivos estáticos de `frontend/` em Apache/LiteSpeed. A configuração da raiz pública fica em `frontend/.htaccess`.

1. Execute `node tools/check-project.cjs --test` na raiz do repositório.
2. Gere o pacote na raiz do repositório.

```powershell
./tools/build-hostinger.ps1 -Destination champion-site-hostinger.zip
```

3. O ZIP contém `index.html`, `js/`, `css/`, `assets/` e `.htaccess` na raiz. Extraia o conteúdo na raiz pública do domínio, normalmente `public_html`.
4. Envie as pastas alteradas por completo, incluindo `css/pages/` e `js/pages/`.
5. Preserve arquivos remotos que não fazem parte do repositório. A instalação atual tem conteúdo exclusivo no servidor, incluindo `guias.html` e `guias/`.
6. Limpe o cache LiteSpeed quando necessário e confira as páginas públicas.

O empacotador verifica presença de `.htaccess`, caminhos internos e hashes. Ele recusa sobrescrever um ZIP existente.

### Cache e ordem de publicação

As URLs de CSS e JavaScript usam parâmetros `?v=...`. Ao mudar um arquivo já publicado, atualize as referências e confira seus imports internos. Um upload parcial pode combinar HTML novo com scripts ou estilos antigos.

Publique os assets novos antes ou junto dos HTMLs que os usam. `404.html` deve acompanhar `.htaccess`. Os scripts de página seguem a ordem declarada no HTML.

### Rotas e conferência

| Endereço | Comportamento esperado |
| --- | --- |
| `/` | Página inicial |
| `/produtos` | Catálogo, mesmo existindo a pasta `produtos/` |
| `/produtos/difly` | HTML estático do produto, quando gerado |
| `/produtos/<handle>` sem HTML gerado | Template `produto.html` com parâmetro `p` |
| `/downloads`, `/blog`, `/contato` | Páginas públicas |
| `/checkout` | Resumo e encaminhamento à Shopify |
| `/login-admin`, `/login-blog` | Entradas dos painéis |
| Endereço inexistente | HTTP 404 com página própria |
| `www.champion.ind.br` | HTTP 301 para o domínio sem `www` |

Depois do upload, confira produto e apresentação, carrinho, início do checkout, chat, formulário, blog, downloads e login. Verifique CSS e scripts na aba Network. O status 200 de um HTML isolado não confirma que os módulos foram carregados.

## Backend no Railway

O serviço usa `backend/` como raiz. As dependências são definidas em `package.json` e `package-lock.json`. O Railway configura `PORT`.

```text
Instalação       npm ci
Inicialização    node server.js
Healthcheck      /api/health
```

Configure os serviços no ambiente do Railway conforme `backend/.env.example`. O `dotenv` permite desenvolver com `backend/.env`.

O frontend utiliza `https://champion-production-cab6.up.railway.app`. Alterar esse endereço exige revisar consumidores, CORS e callback Shopify.

```bash
curl https://champion-production-cab6.up.railway.app/api/health
```

A resposta informa a configuração e testa uma leitura no Firestore. Drive, conta Shopify e IA também dependem de seus respectivos fluxos autenticados ou funcionais.

## Firebase

O frontend usa Auth, Firestore e Storage configurados em `frontend/js/firebase-config.js`. O backend usa Firebase Admin com credenciais do ambiente.

As regras ficam em `config/firebase/firestore.rules` e `config/firebase/storage.rules`, referenciadas pelo `firebase.json` da raiz. O documento `blogAdmins/{uid}` com `active: true` autoriza a administração. O guia editorial fica em `FIREBASE-BLOG.md`.

`firebase.json` mantém Hosting e Cloud Functions como alternativa à Hostinger. O predeploy copia `frontend/produto.html` para o template da função. `functions/index.js` ainda utiliza o domínio `ofertaschampion.com.br` e consulta o catálogo Firestore. Confira esses valores ao preparar uma publicação por esse caminho.

## Conta Shopify e domínio da API

O callback cria um cookie `HttpOnly`, `Secure`, `SameSite=None`. Registre a URL exata de `/api/conta/callback` no aplicativo Customer Account API e use a mesma origem em `BACKEND_URL`.

O backend exige `ALLOWED_ORIGINS` nas rotas de conta. Inclua os domínios públicos autorizados e as origens locais utilizadas.

Com site e API em domínios diferentes, o funcionamento da sessão depende da política de cookies do navegador. Valide desktop e celular. Usar um domínio próprio da API exige configurar DNS, Railway, callback e consumidores em conjunto.

## DNS interno da Champion

A zona interna de `champion.ind.br` pode ser administrada pelo Active Directory. Confira a resolução dentro da empresa antes de alterar o domínio do site ou adicionar um subdomínio de API.

```powershell
Resolve-DnsName champion.ind.br -Type A
curl.exe -I https://www.champion.ind.br/
```

O domínio canônico precisa resolver para a instalação correta também na rede interna. Alterações no DNS interno devem preservar os registros necessários ao Active Directory.

## Arquivos de operação

`frontend/`, `backend/`, `functions/`, `config/firebase/` e configurações de CI/deploy compõem o projeto. Imagens e vídeos locais podem ser referenciados por banners, artigos e dados persistidos no CMS, mesmo quando uma busca textual não encontra seu nome.
