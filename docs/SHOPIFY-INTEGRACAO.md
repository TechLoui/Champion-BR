# Shopify na Champion

## Catálogo e carrinho

`frontend/js/shopify-config.js` define domínio da loja, token público Storefront, versão e namespace de metafields. `shopify-client.js` consulta produtos e cria o carrinho pela API GraphQL.

O chat tem seu cliente em `backend/lib/shopify.js`. Ele aceita `SHOPIFY_DOMAIN`, `SHOPIFY_STOREFRONT_TOKEN`, `SHOPIFY_API_VERSION` e `SHOPIFY_METAFIELD_NAMESPACE` no ambiente. Os padrões são os utilizados pelo site.

A configuração de exibição do CMS fica em `siteSettings/catalogVisibility`. A vitrine combina essa configuração com os produtos Shopify. Preço, estoque e variantes da compra são consultados na loja.

### Apresentações e famílias

Algumas apresentações são produtos separados na Shopify. Os metafields `custom.familia` e `custom.apresentacao` permitem agrupá-los sem alterar SKUs ou URLs existentes.

| Campo | Exemplo | Uso |
| --- | --- | --- |
| `custom.familia` | `difly` | Identificador comum da família |
| `custom.apresentacao` | `Sachê 20 g` | Rótulo da apresentação |

Metafields de conteúdo e agrupamento são consumidos por `shopify-client.js`, `products-cms.js` e `tools/gerar-produtos.js`.

## Checkout

1. O navegador guarda o carrinho em `localStorage`, na chave `champion-cart`.
2. `checkout.html` carrega `frontend/js/pages/checkout.js`.
3. O script resolve as variantes e chama `createShopifyCheckout()`.
4. A mutation `cartCreate` retorna `cart.checkoutUrl`.
5. O comprador segue para o checkout hospedado Shopify, onde informa entrega e pagamento.

O fluxo resolve carrinhos antigos que ainda não têm `variantId`. Antes de redirecionar, registra o início do checkout e utiliza o linker de métricas quando disponível.

A interface atual mostra o resumo e encaminha o pagamento. Códigos de Pix e linha digitável de boleto exigem integração com os dados da cobrança emitida pelo provedor.

## Conta do cliente Shopify

O aplicativo Customer Account API tem client ID e secret próprios. O token Storefront atende catálogo e carrinho.

O fluxo está em `backend/routes/conta.js`.

1. `/api/conta/login` cria `state` e PKCE e inicia a autenticação Shopify.
2. A Shopify autentica o cliente e retorna para `/api/conta/callback`.
3. O backend verifica o fluxo, troca o código e salva a sessão em `customerSessions` no Firestore.
4. O navegador recebe um identificador em cookie `HttpOnly`.
5. `frontend/js/conta-shopify.js` consulta `/eu` e `/pedidos` com esse cookie.

| Método | Rota | Resposta/ação |
| --- | --- | --- |
| `GET` | `/api/conta/login` | Redirecionar para autenticação |
| `GET` | `/api/conta/callback` | Criar sessão e retornar ao site |
| `GET` | `/api/conta/eu` | Estado de login, nome e e-mail |
| `GET` | `/api/conta/pedidos` | ID, número, data, pagamento, envio, total, moeda e itens |
| `POST` | `/api/conta/sair` | Encerrar sessão local |

A consulta traz os 20 pedidos mais recentes do comprador e até 20 itens por pedido. O envio segue a consulta de fulfillment existente. O frontend traduz os status para português.

### Configuração do servidor

```dotenv
SHOPIFY_SHOP_ID=seu-shop-id
SHOPIFY_CUSTOMER_CLIENT_ID=seu-client-id
SHOPIFY_CUSTOMER_CLIENT_SECRET=seu-client-secret
SHOPIFY_CUSTOMER_API_VERSION=2024-10
BACKEND_URL=https://seu-backend
SITE_URL=https://champion.ind.br
ALLOWED_ORIGINS=https://champion.ind.br,https://www.champion.ind.br
```

A versão acima representa o padrão definido no código. Revise compatibilidade e schema ao planejar sua atualização.

Registre `https://seu-backend/api/conta/callback` como URL de retorno do aplicativo. O ambiente local também precisa de callback autorizado compatível com o fluxo testado.

A descoberta pública da loja fica em `https://shopify.com/authentication/57535168647/.well-known/openid-configuration`, com endpoints e métodos de autenticação suportados.

## Compatibilidade com o cadastro anterior

`customer-store.js` e `order-store.js` continuam atendendo cadastro, perfil e administração local/Firebase. `cliente-conta.html`, a área de perfil e os relatórios existentes ainda utilizam esses módulos.

Os pedidos Shopify aparecem no bloco `shopifyOrders` de `minha-conta.html`. O histórico local/Firebase e a autenticação Shopify têm origens e sessões próprias. Uma alteração desse modelo exige revisar os dois fluxos e seus consumidores.

## Validação

Confira catálogo, família/apresentação, disponibilidade, carrinho, início do checkout e atribuição de métricas. Para pedidos reais, faça o login do comprador e confira `/api/conta/pedidos`. Erros GraphQL da consulta são registrados no Railway.

As políticas de cookies dependem dos domínios do site e da API. Publicação e DNS estão documentados em `PRODUCAO.md`.
