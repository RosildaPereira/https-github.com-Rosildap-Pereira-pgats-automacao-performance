import { Trend, Rate, Counter } from 'k6/metrics';

export const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
export const ADMIN_EMAIL = __ENV.ADMIN_EMAIL || 'admin@ecommerce.local';
export const ADMIN_PASSWORD = __ENV.ADMIN_PASSWORD || '123456';

export const jsonHeaders = {
  'Content-Type': 'application/json',
  Accept: 'application/json',
};

export function authHeaders(token) {
  return {
    ...jsonHeaders,
    Authorization: `Bearer ${token}`,
  };
}

export const productsDuration = new Trend('custom_products_duration');
export const searchDuration = new Trend('custom_search_duration');
export const ordersDuration = new Trend('custom_orders_duration');
export const loginDuration = new Trend('custom_login_duration');
export const appErrorRate = new Rate('custom_app_error_rate');
export const uniqueRegistrations = new Counter('custom_unique_registrations');
export const checkoutSuccess = new Counter('custom_checkout_success');
