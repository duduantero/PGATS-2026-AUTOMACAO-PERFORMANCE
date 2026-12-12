import http from 'k6/http';
import { check } from 'k6';
import { productLifecycleRate } from '../helpers/metrics.js';

export function createCategory(baseUrl, token, categoryName) {
  const res = http.post(
    `${baseUrl}/categories`,
    JSON.stringify({ name: categoryName }),
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      tags: { name: 'POST /categories' },
    }
  );

  check(res, {
    'create category status é 201': (r) => r.status === 201,
  });

  return res.json('id');
}

export function manageProductLifecycle(baseUrl, token, productPayload) {
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  // 1. Criar produto (POST /products)
  const createRes = http.post(`${baseUrl}/products`, JSON.stringify(productPayload), {
    headers: authHeaders,
    tags: { name: 'POST /products' },
  });

  const createdOk = check(createRes, {
    'create product status é 201': (r) => r.status === 201,
  });

  if (!createdOk) {
    productLifecycleRate.add(false);
    return;
  }

  // Reaproveitamento do ID do produto recém-criado
  const productId = createRes.json('id');

  // 2. Atualizar produto (PATCH /products/{id})
  const patchRes = http.patch(
    `${baseUrl}/products/${productId}`,
    JSON.stringify({ price: productPayload.price + 10, stock: 80 }),
    {
      headers: authHeaders,
      tags: { name: 'PATCH /products/{id}' },
    }
  );

  const updatedOk = check(patchRes, {
    'patch product status é 200': (r) => r.status === 200,
  });

  // 3. Remover produto para não poluir a memória da API (DELETE /products/{id})
  const deleteRes = http.del(`${baseUrl}/products/${productId}`, null, {
    headers: authHeaders,
    tags: { name: 'DELETE /products/{id}' },
  });

  const deletedOk = check(deleteRes, {
    'delete product status é 204': (r) => r.status === 204,
  });

  productLifecycleRate.add(createdOk && updatedOk && deletedOk);
}