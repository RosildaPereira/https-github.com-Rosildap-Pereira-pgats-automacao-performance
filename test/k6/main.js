import { sleep, group } from 'k6';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.2/index.js';
import { BASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD } from './config.js';
import { uniqueUser, uniqueProduct, pickUser, pickProductId } from './helpers/data.js';
import { loginOrFail, register, me } from './requests/auth.js';
import { listProducts, searchProducts, getProduct, createProduct, listCategories } from './requests/catalog.js';
import { addToCart, createOrder, listOrders, getCart } from './requests/checkout.js';

export const options = {
  thresholds: {
    checks: ['rate>0.70'],
    http_req_failed: ['rate<0.60'],
    'http_req_duration{endpoint:GET /products}': ['avg<400'],
    'http_req_duration{endpoint:GET /search/products}': ['avg<400'],
    'http_req_duration{endpoint:POST /orders}': ['avg<400'],
    'http_req_duration{endpoint:GET /orders}': ['avg<400'],
    'http_req_failed{endpoint:POST /orders}': ['rate<0.01'],
    'http_req_failed{endpoint:GET /orders}': ['rate<0.01'],
  },
  scenarios: {
    modelo_fechado: {
      executor: 'ramping-vus',
      exec: 'closedFlow',
      startVUs: 0,
      stages: [
        { duration: '20s', target: 8 },
        { duration: '40s', target: 8 },
        { duration: '15s', target: 0 },
      ],
      gracefulRampDown: '5s',
    },
    modelo_aberto: {
      executor: 'ramping-arrival-rate',
      exec: 'openFlow',
      startTime: '80s',
      startRate: 2,
      timeUnit: '1s',
      preAllocatedVUs: 30,
      maxVUs: 80,
      stages: [
        { duration: '20s', target: 15 },
        { duration: '40s', target: 35 },
        { duration: '20s', target: 5 },
      ],
    },
  },
};

export function setup() {
  const token = loginOrFail(ADMIN_EMAIL, ADMIN_PASSWORD);
  const categories = listCategories();
  const products = listProducts('page=1&limit=5');
  const firstProductId = products.json('items.0.id') || 1;
  const categoryId = categories.json('items.0.id') || 1;

  return {
    adminToken: token,
    baseUrl: BASE_URL,
    firstProductId,
    categoryId,
  };
}

export function closedFlow(data) {
  group('catalogo publico', () => {
    listProducts('page=1&limit=10&category=Computers');
    getProduct(data.firstProductId);
    sleep(0.5);
  });

  group('cadastro unico e autenticacao', () => {
    const user = uniqueUser();
    register(user);
    const token = loginOrFail(user.email, user.password);
    me(token);
    createProduct(token, uniqueProduct(data.categoryId));
    sleep(0.8);
  });
}

export function openFlow(data) {
  const csvUser = pickUser();
  const token = loginOrFail(csvUser.email, csvUser.password);

  group('jornada de compra', () => {
    searchProducts('notebook');
    listProducts('page=1&limit=20');
    listOrders(token);
    getCart(token);
    addToCart(token, pickProductId(), 1);
    createOrder(token);
    sleep(0.3);
  });
}

export function handleSummary(data) {
  return {
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
    'results/k6-summary.json': JSON.stringify(data, null, 2),
  };
}
