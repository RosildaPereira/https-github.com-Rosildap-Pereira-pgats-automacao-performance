import { SharedArray } from 'k6/data';

export const testUsers = new SharedArray('usuarios_csv', function () {
  return open('../data/users.csv')
    .split('\n')
    .slice(1)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const [email, password, name] = line.split(',');
      return { email, password, name };
    });
});

export function uniqueUser() {
  const stamp = `${Date.now()}_${__VU}_${__ITER}_${Math.floor(Math.random() * 1e6)}`;
  return {
    name: `Load User ${stamp}`,
    email: `load.user.${stamp}@pgats.test`,
    password: '123456',
  };
}

export function uniqueProduct(categoryId) {
  const stamp = `${Date.now()}_${__VU}_${__ITER}_${Math.floor(Math.random() * 1e6)}`;
  return {
    name: `Produto K6 ${stamp}`,
    description: `Cadastro dinâmico gerado no teste de carga ${stamp}`,
    categoryId: categoryId || 1,
    price: Number((19.9 + (__VU % 50) * 3.17).toFixed(2)),
    stock: 10 + (__ITER % 20),
  };
}

export function pickUser() {
  return testUsers[__VU % testUsers.length];
}

export function pickProductId() {
  return 1 + (__VU % 50);
}
