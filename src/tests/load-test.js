import { sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { thresholds } from '../config/thresholds.js';
import { generateUniqueUser, generateUniqueProduct } from '../helpers/dataGenerator.js';
import { login, registerUser, updateProfile } from '../requests/auth.request.js';
import { searchProducts, getProductStock } from '../requests/search.request.js';
import { createCategory, manageProductLifecycle } from '../requests/catalog.request.js';

// Variáveis de ambiente com valores padrão para execução local
const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const ADMIN_EMAIL = __ENV.ADMIN_EMAIL || 'admin@ecommerce.local';
const ADMIN_PASSWORD = __ENV.ADMIN_PASSWORD || '123456';

// Massa de dados externa compartilhada em memória entre todos os VUs
const searchFilters = new SharedArray('searchFilters', function () {
  return JSON.parse(open('../../data/search-filters.json'));
});

export const options = {
  thresholds,
  scenarios: {
    // 1. MODELO FECHADO DE CARGA (baseado em Usuários Virtuais - VUs)
    customer_journey_closed_model: {
      executor: 'ramping-vus',
      exec: 'customerJourney',
      startVUs: 0,
      stages: [
        { duration: '15s', target: 10 }, // Ramp-up: sobe para 10 VUs
        { duration: '30s', target: 10 }, // Platô: mantém 10 VUs simultâneos
        { duration: '15s', target: 0 },  // Ramp-down: reduz gradualmente para 0
      ],
    },
    // 2. MODELO ABERTO DE CARGA (baseado em Taxa de Vazão / Arrival Rate)
    catalog_throughput_open_model: {
      executor: 'ramping-arrival-rate',
      exec: 'catalogManagement',
      startRate: 1,
      timeUnit: '1s',
      preAllocatedVUs: 10,
      maxVUs: 30,
      stages: [
        { duration: '15s', target: 5 }, // Ramp-up: atinge 5 iterações/segundo
        { duration: '30s', target: 5 }, // Platô: mantém taxa constante de 5 RPS
        { duration: '15s', target: 0 }, // Ramp-down: desacelera para 0 RPS
      ],
    },
  },
};

// Preparação prévia do ambiente antes do início dos VUs
export function setup() {
  const adminToken = login(BASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD);
  const categoryId = createCategory(BASE_URL, adminToken, `PerfCategory_${Date.now()}`);

  return { adminToken, categoryId };
}

// Fluxo do Modelo Fechado: Cadastro, Perfil, Busca e Consulta de Estoque
export function customerJourney() {
  // Geração dinâmica de dados únicos
  const uniqueUser = generateUniqueUser(__VU, __ITER);

  // Cadastro e reaproveitamento do token JWT
  const userToken = registerUser(BASE_URL, uniqueUser);
  sleep(1); // Think time simulando leitura

  // Atualização de perfil autenticado
  updateProfile(BASE_URL, userToken, `${uniqueUser.name} Atualizado`);
  sleep(1);

  // Seleção de filtro da massa de dados externa (SharedArray)
  const filter = searchFilters[__ITER % searchFilters.length];
  const productId = searchProducts(BASE_URL, filter);
  sleep(1);

  // Reaproveitamento do ID do produto retornado na busca
  getProductStock(BASE_URL, productId);
  sleep(1);
}

// Fluxo do Modelo Aberto: CRUD de Produtos (POST -> PATCH -> DELETE)
export function catalogManagement(data) {
  const productPayload = generateUniqueProduct(__VU, __ITER, data.categoryId);
  manageProductLifecycle(BASE_URL, data.adminToken, productPayload);
}