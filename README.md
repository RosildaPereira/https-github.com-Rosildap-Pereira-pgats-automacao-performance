# PGATS – Testes de Performance (K6 + JMeter)

Repositório da disciplina de Automação de Testes de Performance.

- **Trabalho principal (K6):** API de eCommerce — [tiagotaq/ecommerce_performance_lab_api](https://github.com/tiagotaq/ecommerce_performance_lab_api)
- **Trabalho extra (JMeter):** ver pasta `jmeter/`

---

# Trabalho – Desafio de Testes de Performance com K6

Plano de carga contra a **API de eCommerce** (não a API de Pets), com os dois modelos de carga, dados dinâmicos, CSV, `setup`, métricas customizadas e thresholds alinhados ao SLO da aula.

## Pré-requisitos

- Node.js 18+
- Grafana k6 1.0+ (`k6 version`)
- API local em `http://localhost:3000`

## Como subir a API

```bash
git clone https://github.com/tiagotaq/ecommerce_performance_lab_api.git
cd ecommerce_performance_lab_api
npm install
npm start
```

Credencial seed: `admin@ecommerce.local` / `123456`.

## Como executar o teste

Na raiz deste repositório:

```bash
k6 run test/k6/main.js
```

Com variáveis de ambiente e exportação do **web dashboard HTML**:

```powershell
$env:BASE_URL = "http://localhost:3000"
$env:ADMIN_EMAIL = "admin@ecommerce.local"
$env:ADMIN_PASSWORD = "123456"
$env:K6_WEB_DASHBOARD = "true"
$env:K6_WEB_DASHBOARD_EXPORT = "results/k6-web-dashboard.html"
$env:K6_WEB_DASHBOARD_PORT = "-1"
k6 run test/k6/main.js
```

Duração aproximada: **2 min 40 s** (modelo fechado ~75 s + modelo aberto ~80 s).

Entregáveis gerados:

| Arquivo | Conteúdo |
| --- | --- |
| `results/k6-web-dashboard.html` | Web dashboard da execução |
| `results/k6-summary.json` | Sumário JSON (métricas por endpoint) |
| `docs/bonus-slo.md` | Evidências dos endpoints fora do SLO |

## Estrutura (modularização)

```text
test/k6/
  main.js                 # setup, scenarios, thresholds, handleSummary
  config.js               # env, headers, métricas customizadas
  helpers/data.js         # SharedArray (CSV) + dados únicos
  requests/auth.js        # register / login / me
  requests/catalog.js     # products, search, categories
  requests/checkout.js    # cart e orders
  data/users.csv          # massa data-driven
```

O professor consegue reproduzir o teste com a API pública do lab e a pasta `test/k6`.

---

## Onde cada conceito foi aplicado

### Rampup e Rampdown (stages)

Em `test/k6/main.js`, o cenário `modelo_fechado` usa o executor `ramping-vus` com três estágios: sobe para 8 VUs em 20 s, mantém 40 s e desce a 0 em 15 s (`gracefulRampDown`). O cenário `modelo_aberto` também usa `stages` no `ramping-arrival-rate` (sobe a taxa, sustenta, reduz).

```javascript
stages: [
  { duration: '20s', target: 8 },
  { duration: '40s', target: 8 },
  { duration: '15s', target: 0 },
],
```

### Think Time (`sleep`)

Em `closedFlow` e `openFlow` (`test/k6/main.js`): `sleep(0.5)`, `sleep(0.8)` e `sleep(0.3)` simulam pausa do usuário entre ações, em vez de martelar a API sem intervalo.

### Checks

Cada request em `test/k6/requests/*.js` usa `check()` para status HTTP e campos do JSON (token, `items`, `id`). Exemplos: `POST /auth/login status 200`, `POST /auth/login devolve token`, `GET /products tem items`.

### Thresholds

Em `options.thresholds` de `main.js`. Há critério global (`checks`, `http_req_failed`) e critérios **por tag de endpoint**, iguais ao SLO da aula: média &lt; 400 ms e taxa de erro &lt; 1% em `GET /products`, `GET /search/products`, `POST /orders` e `GET /orders`. Se a API degradar, o k6 **falha o teste** — isso é esperado e alimenta o bônus.

### Geração dinâmica de dados (não repetidos)

`helpers/data.js` → `uniqueUser()` e `uniqueProduct()`. E-mail e nome de produto usam `Date.now()`, `__VU`, `__ITER` e um aleatório, evitando 409 de e-mail duplicado. Usados em `closedFlow` no cadastro e no `POST /products`.

### Reaproveitamento de dados de outra request

1. `setup()` faz login e devolve `adminToken`, `firstProductId` e `categoryId` para os VUs.
2. No fluxo fechado, o token do `login` após o `register` é reutilizado em `GET /auth/me` e `POST /products`.
3. No fluxo aberto, o token do login CSV autentica carrinho e pedidos.

### Variáveis de ambiente

`config.js` lê `__ENV.BASE_URL`, `__ENV.ADMIN_EMAIL` e `__ENV.ADMIN_PASSWORD`, com fallback para localhost e o admin seed. Permite apontar o teste para outro host sem alterar código.

### SharedArray / Data Driven Test

`helpers/data.js` carrega `data/users.csv` uma vez via `SharedArray`. `pickUser()` escolhe um usuário seed (`cliente1` … `cliente10`) por VU no modelo aberto.

### Função `setup`

`export function setup()` em `main.js` autentica o admin, lista categorias e produtos **antes** dos cenários, e devolve o estado compartilhado (`data`) para `closedFlow` e `openFlow`.

### Métricas customizadas

Em `config.js`:

| Métrica | Tipo | Uso |
| --- | --- | --- |
| `custom_products_duration` | Trend | duração de `GET /products` |
| `custom_search_duration` | Trend | duração de `GET /search/products` |
| `custom_orders_duration` | Trend | duração de pedidos |
| `custom_login_duration` | Trend | duração do login |
| `custom_app_error_rate` | Rate | HTTP ≥ 500 (erro da aplicação) |
| `custom_unique_registrations` | Counter | cadastros 201 |
| `custom_checkout_success` | Counter | pedidos 201 |

Preenchidas nos módulos de `requests/`.

### Modelo fechado (usuários virtuais)

Cenário `modelo_fechado`: executor **`ramping-vus`**. A entrada é a quantidade de VUs; a vazão cai se a API ficar lenta (cada VU espera a iteração terminar). Fluxo: catálogo + cadastro único + login + criação de produto.

### Modelo aberto (throughput)

Cenário `modelo_aberto`: executor **`ramping-arrival-rate`** (`startRate`, `timeUnit: '1s'`, `preAllocatedVUs`, `maxVUs`). A entrada é a taxa de iterações por segundo, independente do tempo de resposta. Começa após o fechado (`startTime: '80s'`). Fluxo: login CSV → busca → lista → pedidos → carrinho → checkout.

### Modularização de testes

Requests, dados, config e orquestração ficam em arquivos separados. `main.js` só define carga e encadeia grupos; os HTTP lives em `requests/`.

---

## Trabalho extra – JMeter (API de Pets)

Arquivo: `jmeter/api-pets-performance.jmx`  
Modelos fechado e aberto, login JWT, `POST /pets` e `GET /pets`. Detalhes no histórico do repositório / comentários do plano.

---

## Bônus SLO

A API aplica perfis artificiais de lentidão/erro em alguns endpoints (`src/utils/performance.js` do lab). Relatório com evidências: **`docs/bonus-slo.md`**.
