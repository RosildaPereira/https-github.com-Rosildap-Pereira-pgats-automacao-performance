import http from 'k6/http';
import { check, fail } from 'k6';
import { BASE_URL, jsonHeaders, authHeaders, loginDuration, uniqueRegistrations, appErrorRate } from '../config.js';

export function register(user) {
  const res = http.post(`${BASE_URL}/auth/register`, JSON.stringify(user), {
    headers: jsonHeaders,
    tags: { endpoint: 'POST /auth/register' },
  });

  const ok = check(res, {
    'POST /auth/register status 201': (r) => r.status === 201,
    'POST /auth/register devolve id': (r) => r.json('user.id') !== undefined,
  });
  appErrorRate.add(res.status >= 500);
  if (ok) uniqueRegistrations.add(1);
  return res;
}

export function login(email, password) {
  const res = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({ email, password }),
    { headers: jsonHeaders, tags: { endpoint: 'POST /auth/login' } },
  );
  loginDuration.add(res.timings.duration);

  check(res, {
    'POST /auth/login status 200': (r) => r.status === 200,
    'POST /auth/login devolve token': (r) => Boolean(r.json('token')),
  });
  appErrorRate.add(res.status >= 500);
  return res;
}

export function loginOrFail(email, password) {
  const res = login(email, password);
  const token = res.json('token');
  if (!token) {
    fail(`Falha no login de ${email}: HTTP ${res.status} ${res.body}`);
  }
  return token;
}

export function me(token) {
  const res = http.get(`${BASE_URL}/auth/me`, {
    headers: authHeaders(token),
    tags: { endpoint: 'GET /auth/me' },
  });
  check(res, {
    'GET /auth/me status 200': (r) => r.status === 200,
    'GET /auth/me retorna email': (r) => Boolean(r.json('user.email')),
  });
  appErrorRate.add(res.status >= 500);
  return res;
}
