import http from 'k6/http';
import { check } from 'k6';
import { searchDurationTrend } from '../helpers/metrics.js';

export function searchProducts(baseUrl, filter) {
  const query = `q=${encodeURIComponent(filter.q)}&minPrice=${filter.minPrice}&maxPrice=${filter.maxPrice}&page=1&limit=10`;
  const res = http.get(`${baseUrl}/search/products?${query}`, {
    tags: { name: 'GET /search/products' },
  });

  searchDurationTrend.add(res.timings.duration);

  check(res, {
    'search status é 200': (r) => r.status === 200,
    'search retornou array items': (r) => Array.isArray(r.json('items')),
  });

  const items = res.json('items') || [];
  return items.length > 0 ? items[0].id : 1;
}

export function getProductStock(baseUrl, productId) {
  const res = http.get(`${baseUrl}/products/${productId}/stock`, {
    tags: { name: 'GET /products/{id}/stock' },
  });

  check(res, {
    'stock status é 200': (r) => r.status === 200,
  });

  return res;
}