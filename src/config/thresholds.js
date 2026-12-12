export const thresholds = {
  // SLO: Latência máxima esperada até 400ms (p95 garante estabilidade sob carga)
  http_req_duration: ['p(95)<400'],
  // SLO: Máximo de 1% de erros da aplicação
  http_req_failed: ['rate<0.01'],
  // Garantia de que todas as validações funcionais (checks) passem em pelo menos 99%
  checks: ['rate>0.99'],
  // Thresholds aplicados às métricas customizadas
  search_products_duration: ['p(95)<400'],
  product_lifecycle_success: ['rate>0.99'],
};