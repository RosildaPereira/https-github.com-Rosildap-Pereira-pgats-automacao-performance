# Bônus – Endpoints fora do SLO (API de eCommerce)

Execução de referência: **13/12/2026**, script `test/k6/main.js`, API `http://localhost:3000` ([tiagotaq/ecommerce_performance_lab_api](https://github.com/tiagotaq/ecommerce_performance_lab_api)).

Artefatos da mesma execução:

- `results/k6-web-dashboard.html`
- `results/k6-summary.json`

## SLO informado no enunciado

Para **todos** os endpoints:

| Critério | Valor esperado |
| --- | --- |
| Latência / duração **média** | até **400 ms** |
| Taxa de erros da **aplicação** | até **1%** |

Erros causados pelo teste (payload inválido, estoque esgotado, etc.) não entram neste bônus. Os desvios abaixo são **503** e atraso artificial da API.

## Como a API injeta lentidão e erro

Arquivo `src/utils/performance.js` do lab:

```javascript
if (profile === 'gradual-latency') delay = rate <= 30 ? 50 : rate <= 60 ? 200 : rate <= 100 ? 800 : 2500;
if (profile === 'abrupt-latency') delay = rate <= 60 ? 50 : 2000;
if (profile === 'gradual-errors') { delay = 50; errorChance = rate <= 30 ? 0 : rate <= 60 ? .15 : rate <= 100 ? .30 : .80; }
if (profile === 'abrupt-errors') { delay = 50; errorChance = rate <= 10 ? 0 : .90; }
```

Uso nos endpoints (`src/app.js`):

| Endpoint | Perfil | Efeito esperado sob carga |
| --- | --- | --- |
| `GET /products` | `gradual-latency` | delay sobe até 2500 ms conforme o RPS |
| `GET /search/products` | `abrupt-latency` | após ~60 req/s, delay de **2000 ms** |
| `POST /orders` | `abrupt-errors` | após ~10 req/s, **~90% de 503** |
| `GET /orders` | `gradual-errors` | chance de 503 cresce com o RPS |

## Requests realizadas no teste

Fluxo aberto (`openFlow` em `test/k6/main.js`), com JWT reutilizado do login:

```text
GET  /search/products?q=notebook&limit=10
GET  /products?page=1&limit=20
GET  /orders
GET  /cart
POST /cart/items   { "productId": <1–50>, "quantity": 1 }
POST /orders
```

Tags k6: `endpoint:GET /products`, `endpoint:GET /search/products`, `endpoint:POST /orders`, `endpoint:GET /orders`.

Thresholds no script (os mesmos valores do SLO):

```javascript
'http_req_duration{endpoint:GET /products}': ['avg<400'],
'http_req_duration{endpoint:GET /search/products}': ['avg<400'],
'http_req_failed{endpoint:POST /orders}': ['rate<0.01'],
'http_req_failed{endpoint:GET /orders}': ['rate<0.01'],
```

O k6 encerrou com **exit code 99** e a mensagem:

```text
thresholds on metrics 'http_req_duration{endpoint:GET /products},
http_req_duration{endpoint:GET /search/products},
http_req_failed{endpoint:GET /orders},
http_req_failed{endpoint:POST /orders}' have been crossed
```

## Métricas observadas (acima do SLO)

Valores extraídos de `results/k6-summary.json` (mesma execução do dashboard HTML).

### 1) `GET /products` — latência média acima de 400 ms

| Métrica | Valor | SLO | Resultado |
| --- | --- | --- | --- |
| Request | `GET http://localhost:3000/products?page=1&limit=20` (e listagens no fluxo fechado) | — | — |
| Duração média | **1139 ms** (1,14 s) | ≤ 400 ms | **FORA** (~2,8× o SLO) |
| p95 | **2748 ms** | — | — |
| Mín. / Máx. | 53 ms / 3559 ms | — | — |
| Threshold `avg<400` | falhou | — | evidência no k6 |

Causa alinhada ao perfil `gradual-latency`: com RPS acima de 100 a API espera 2500 ms de propósito.

### 2) `GET /search/products` — latência média acima de 400 ms

| Métrica | Valor | SLO | Resultado |
| --- | --- | --- | --- |
| Request | `GET http://localhost:3000/search/products?q=notebook&limit=10` | — | — |
| Duração média | **1782 ms** (1,78 s) | ≤ 400 ms | **FORA** (~4,5× o SLO) |
| p95 | **2273 ms** | — | — |
| Mín. / Máx. | 57 ms / 2986 ms | — | — |
| Threshold `avg<400` | falhou | — | evidência no k6 |

Causa alinhada ao perfil `abrupt-latency`: acima de ~60 req/s o delay fixo é 2000 ms. A mediana (2028 ms) confirma esse patamar.

### 3) `POST /orders` — taxa de erro da aplicação acima de 1% (extra)

| Métrica | Valor | SLO | Resultado |
| --- | --- | --- | --- |
| Request | `POST http://localhost:3000/orders` (carrinho preenchido, JWT válido) | — | — |
| `http_req_failed` | **91,03%** (975 falhas / 1071 amostras) | ≤ 1% | **FORA** |
| Duração média | 115 ms | ≤ 400 ms | dentro da latência |
| Threshold `rate<0.01` | falhou | — | evidência no k6 |

O corpo da falha é **503** com mensagem `Falha temporária ao processar a solicitação` (lançada por `applyProfile('abrupt-errors')`). Não é payload inválido: o mesmo VU autentica, adiciona item ao carrinho e só então cria o pedido.

### 4) `GET /orders` — taxa de erro da aplicação acima de 1% (extra)

| Métrica | Valor | SLO | Resultado |
| --- | --- | --- | --- |
| Request | `GET http://localhost:3000/orders` (JWT válido) | — | — |
| `http_req_failed` | **49,11%** (526 falhas / 1071 amostras) | ≤ 1% | **FORA** |
| Duração média | 151 ms | ≤ 400 ms | dentro da latência |
| Threshold `rate<0.01` | falhou | — | evidência no k6 |

Perfil `gradual-errors`: a chance de 503 sobe de 0% até 80% conforme o RPS.

## Métricas customizadas da mesma execução

| Métrica k6 | Valor |
| --- | --- |
| `custom_products_duration` (avg) | 1139 ms |
| `custom_search_duration` (avg) | 1782 ms |
| `custom_app_error_rate` | 16,3% (HTTP ≥ 500) |
| `custom_checkout_success` | 96 pedidos 201 |
| `http_reqs` | 9150 |
| `iterations` | 1346 |
| duração | ~2 min 42 s |

## Como reproduzir

1. Subir a API (`npm start` no repositório do lab).
2. Na raiz deste projeto:

```powershell
$env:K6_WEB_DASHBOARD = "true"
$env:K6_WEB_DASHBOARD_EXPORT = "results/k6-web-dashboard.html"
$env:K6_WEB_DASHBOARD_PORT = "-1"
k6 run test/k6/main.js
```

3. Conferir no console as linhas `✗ { endpoint:GET /products }` e `✗ { endpoint:GET /search/products }` (média) e as taxas de `http_req_failed` de `POST /orders` e `GET /orders`.
4. Abrir `results/k6-web-dashboard.html` e `results/k6-summary.json`.

## Conclusão

Foram identificados **pelo menos dois** (na prática quatro) endpoints fora do SLO:

1. **`GET /products`** — média **1139 ms** (> 400 ms)
2. **`GET /search/products`** — média **1782 ms** (> 400 ms)
3. **`POST /orders`** — **91%** de erros da API (> 1%)
4. **`GET /orders`** — **49%** de erros da API (> 1%)

O dashboard HTML e o JSON anexados comprovam a medição; o código-fonte do lab explica o mecanismo.
