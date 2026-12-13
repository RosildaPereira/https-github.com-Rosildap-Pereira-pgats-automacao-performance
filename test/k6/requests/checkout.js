import http from 'k6/http';
import { check } from 'k6';
import { BASE_URL, authHeaders, ordersDuration, appErrorRate, checkoutSuccess } from '../config.js';

export function addToCart(token, productId, quantity = 1) {
  const res = http.post(
    `${BASE_URL}/cart/items`,
    JSON.stringify({ productId, quantity }),
    { headers: authHeaders(token), tags: { endpoint: 'POST /cart/items' } },
  );
  check(res, {
    'POST /cart/items status 201': (r) => r.status === 201,
  });
  appErrorRate.add(res.status >= 500);
  return res;
}

export function createOrder(token) {
  const res = http.post(`${BASE_URL}/orders`, null, {
    headers: authHeaders(token),
    tags: { endpoint: 'POST /orders' },
  });
  ordersDuration.add(res.timings.duration);
  const ok = check(res, {
    'POST /orders 201 ou 503 da API': (r) => r.status === 201 || r.status === 503,
  });
  appErrorRate.add(res.status >= 500);
  if (res.status === 201) checkoutSuccess.add(1);
  return res;
}

export function listOrders(token) {
  const res = http.get(`${BASE_URL}/orders`, {
    headers: authHeaders(token),
    tags: { endpoint: 'GET /orders' },
  });
  ordersDuration.add(res.timings.duration);
  check(res, {
    'GET /orders 200 ou 503 da API': (r) => r.status === 200 || r.status === 503,
  });
  appErrorRate.add(res.status >= 500);
  return res;
}

export function getCart(token) {
  const res = http.get(`${BASE_URL}/cart`, {
    headers: authHeaders(token),
    tags: { endpoint: 'GET /cart' },
  });
  check(res, {
    'GET /cart status 200': (r) => r.status === 200,
  });
  appErrorRate.add(res.status >= 500);
  return res;
}
