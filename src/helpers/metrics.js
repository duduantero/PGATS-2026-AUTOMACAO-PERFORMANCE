import { Trend, Counter, Rate } from 'k6/metrics';

export const searchDurationTrend = new Trend('search_products_duration', true);
export const usersRegisteredCounter = new Counter('users_registered_total');
export const productLifecycleRate = new Rate('product_lifecycle_success');
