import http from 'k6/http';
import { check } from 'k6';
import {
  BASE_URL,
  jsonHeaders,
  authHeaders,
  productsDuration,
  searchDuration,
  appErrorRate,
} from '../config.js';

export function listProducts(query = 'page=1&limit=10') {
  const res = http.get(`${BASE_URL}/products?${query}`, {
    headers: jsonHeaders,
    tags: { endpoint: 'GET /products' },
  });
  productsDuration.add(res.timings.duration);
  check(res, {
    'GET /products status 200': (r) => r.status === 200,
    'GET /products tem items': (r) => Array.isArray(r.json('items')),
  });
  appErrorRate.add(res.status >= 500);
  return res;
}

export function searchProducts(q = 'notebook') {
  const res = http.get(`${BASE_URL}/search/products?q=${encodeURIComponent(q)}&limit=10`, {
    headers: jsonHeaders,
    tags: { endpoint: 'GET /search/products' },
  });
  searchDuration.add(res.timings.duration);
  check(res, {
    'GET /search/products status 200': (r) => r.status === 200,
    'GET /search/products tem items': (r) => Array.isArray(r.json('items')),
  });
  appErrorRate.add(res.status >= 500);
  return res;
}

export function getProduct(id) {
  const res = http.get(`${BASE_URL}/products/${id}`, {
    headers: jsonHeaders,
    tags: { endpoint: 'GET /products/:id' },
  });
  check(res, {
    'GET /products/:id status 200': (r) => r.status === 200,
    'GET /products/:id tem id': (r) => r.json('id') === id || r.status !== 200,
  });
  appErrorRate.add(res.status >= 500);
  return res;
}

export function createProduct(token, payload) {
  const res = http.post(`${BASE_URL}/products`, JSON.stringify(payload), {
    headers: authHeaders(token),
    tags: { endpoint: 'POST /products' },
  });
  check(res, {
    'POST /products status 201': (r) => r.status === 201,
    'POST /products devolve id': (r) => r.json('id') !== undefined,
  });
  appErrorRate.add(res.status >= 500);
  return res;
}

export function listCategories() {
  const res = http.get(`${BASE_URL}/categories`, {
    headers: jsonHeaders,
    tags: { endpoint: 'GET /categories' },
  });
  check(res, {
    'GET /categories status 200': (r) => r.status === 200,
  });
  appErrorRate.add(res.status >= 500);
  return res;
}
