//Geração dinâmica de usuários e produtos únicos
export function generateUniqueUser(vu, iter) {
  const uniqueSuffix = `${vu}_${iter}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  return {
    name: `Usuario Teste ${vu}-${iter}`,
    email: `perf_${uniqueSuffix}@ecommerce.local`,
    password: 'Password123!',
  };
}

export function generateUniqueProduct(vu, iter, categoryId) {
  const uniqueSuffix = `${vu}-${iter}-${Date.now()}`;
  return {
    name: `Produto Carga ${uniqueSuffix}`,
    description: 'Produto gerado automaticamente durante teste de performance k6',
    categoryId: categoryId,
    price: Number((Math.random() * 500 + 50).toFixed(2)),
    stock: 50,
  };
}