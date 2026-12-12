# Teste de Carga com k6 — E-commerce Performance Lab API

Projeto de testes de performance automatizados utilizando **Grafana k6** para validar os Objetivos de Nível de Serviço (SLOs) da [**E-commerce Performance Lab API**](https://github.com/tiagotaq/ecommerce_performance_lab_api). 

## Objetivos de Nível de Serviço (SLOs)

- **Latência máxima esperada:** Até `400 ms` (`p(95) < 400ms`).
- **Taxa máxima de erros:** Inferior a `1%` (`http_req_failed < 0.01`).

## Arquitetura do Projeto

```text
├── data/
│   └── search-filters.json       # Massa de dados externa para buscas
├── reports/
│   └── dashboard-execucao.html   # Relatório exportado do k6 Web Dashboard
└── src/
    ├── config/
    │   └── thresholds.js         # Critérios de aceitação (SLOs)
    ├── helpers/
    │   ├── dataGenerator.js      # Fábrica de payloads dinâmicos
    │   └── metrics.js            # Definição de métricas customizadas
    ├── requests/
    │   ├── auth.request.js       # Serviços de autenticação e perfil
    │   ├── catalog.request.js    # Serviços de categorias e produtos
    │   └── search.request.js     # Serviços de busca e consulta de estoque
    └── tests/
        └── load-test.js          # Orquestração dos cenários e estágios de carga

```

## Mapeamento dos Conceitos Aplicados no Código

Abaixo está o detalhamento de onde e como cada requisito técnico de testes de performance com **k6** foi implementado na estrutura do projeto:

| Conceito | Arquivo(s) | Onde e Como foi Aplicado |
| :--- | :--- | :--- |
| **1. Ramp-up e Ramp-down (`stages`)** | `src/tests/load-test.js` | Definido no array `stages` dentro de `options.scenarios` para ambos os cenários: **15s** de elevação gradual (*ramp-up*), **30s** de sustentação em platô e **15s** de redução gradual até `0` (*ramp-down*). |
| **2. Think Time (`sleep`)** | `src/tests/load-test.js` | Aplicado na função `customerJourney()` através de chamadas `sleep(1)` entre o cadastro, atualização de perfil, busca de produtos e consulta de estoque, simulando o tempo de leitura e navegação de um usuário real. |
| **3. Checks** | `src/requests/auth.request.js`<br>`src/requests/catalog.request.js`<br>`src/requests/search.request.js` | Implementado com a função `check()` do k6 após cada requisição HTTP para validar os códigos de status esperados (`200`, `201`, `204`) e a integridade do corpo JSON (presença de `token` JWT e do array `items`). |
| **4. Thresholds** | `src/config/thresholds.js` | Configurado no objeto `thresholds` (importado em `options.thresholds` no `load-test.js`) definindo os SLOs do projeto: latência `http_req_duration: ['p(95)<400']`, taxa de erros `http_req_failed: ['rate<0.01']`, aprovação funcional `checks: ['rate>0.99']` e metas para as métricas customizadas. |
| **5. Geração dinâmica de dados** | `src/helpers/dataGenerator.js` | Implementado nas funções `generateUniqueUser(vu, iter)` e `generateUniqueProduct(vu, iter, categoryId)`, que combinam `__VU`, `__ITER` e `Date.now()` para gerar e-mails e nomes de produtos exclusivos a cada iteração, evitando conflitos (`409`). |
| **6. Reaproveitamento de dados** | `src/tests/load-test.js`<br>`src/requests/auth.request.js`<br>`src/requests/search.request.js`<br>`src/requests/catalog.request.js` | • O `adminToken` e o `categoryId` gerados no `setup()` são repassados e reutilizados nas requisições de catálogo.<br>• O `userToken` retornado no cadastro (`POST /auth/register`) é reutilizado no header `Authorization: Bearer` em `PATCH /users/me`.<br>• O `productId` retornado em `GET /search/products` é reutilizado em `GET /products/{id}/stock`, assim como o ID retornado em `POST /products` é reutilizado em `PATCH` e `DELETE /products/{id}`. |
| **7. Variáveis de ambiente** | `src/tests/load-test.js` | Lidas no escopo inicial do script via `__ENV.BASE_URL`, `__ENV.ADMIN_EMAIL` e `__ENV.ADMIN_PASSWORD` (com valores padrão para execução local), permitindo alterar a URL alvo e credenciais dinamicamente via CLI (`-e BASE_URL=...`). |
| **8. Massa de dados externa (`SharedArray`)** | `src/tests/load-test.js`<br>`data/search-filters.json` | O arquivo `data/search-filters.json` é carregado uma única vez em memória utilizando `new SharedArray('searchFilters', ...)` no `load-test.js` e consumido de forma rotativa (`searchFilters[__ITER % searchFilters.length]`) nas buscas de produtos. |
| **9. Uso da função `setup`** | `src/tests/load-test.js` | Implementada em `export function setup()`, executada uma única vez antes do início da carga para autenticar o administrador (`POST /auth/login`), criar uma categoria dedicada (`POST /categories`) e retornar `{ adminToken, categoryId }` para os VUs. |
| **10. Métricas customizadas** | `src/helpers/metrics.js`<br>`src/requests/*.request.js` | Criação de três métricas próprias exportadas em `metrics.js` e alimentadas nos módulos de requisição:<br>• `search_products_duration` (`Trend`): mede o tempo específico de resposta da busca.<br>• `users_registered_total` (`Counter`): contabiliza o total de usuários criados com sucesso.<br>• `product_lifecycle_success` (`Rate`): mede a taxa de sucesso do ciclo completo de CRUD de produto. |
| **11. Modelo fechado de carga** | `src/tests/load-test.js` | Configurado no cenário `customer_journey_closed_model` utilizando o executor `ramping-vus`, no qual o volume de carga é controlado diretamente pela quantidade de Usuários Virtuais simultâneos (escalando até `10 VUs`). |
| **12. Modelo aberto de carga** | `src/tests/load-test.js` | Configurado no cenário `catalog_throughput_open_model` utilizando o executor `ramping-arrival-rate`, no qual novas iterações são disparadas a uma taxa fixa de vazão (`target: 5` iterações por segundo / RPS), independentemente do tempo de resposta da API. |
| **13. Modularização** | `src/config/`<br>`src/helpers/`<br>`src/requests/`<br>`src/tests/` | Estrutura dividida em módulos ES6 por responsabilidade: `config/` (critérios de aceite), `helpers/` (fábrica de dados e métricas), `requests/` (encapsulamento das chamadas HTTP por domínio: `auth`, `search` e `catalog`) e `tests/` (orquestração dos cenários). |










## Resultados e Análise da Execução

A execução registrada em `reports/dashboard-execucao.html` teve duração total de **1m02.9s**, processando **1.273 requisições HTTP** distribuídas entre os dois modelos de carga (fechado e aberto), com **347 iterações completas** e **0 interrupções**.

| Métrica | Critério (SLO) | Resultado Obtido | Status |
| :--- | :--- | :--- | :--- |
| **Latência (`http_req_duration`)** | `p(95) < 400ms` | `p(95) = 53.7ms` (máx: `131.17ms`) | Aprovado |
| **Taxa de Falhas (`http_req_failed`)** | `< 1.00%` | `0.00%` (`0 / 1273` falhas) | Aprovado |
| **Checks Funcionais (`checks`)** | `> 99.00%` | `100.00%` (`1504 / 1504` aprovados) | Aprovado |
| **Busca de Produtos (`search_products_duration`)** | `p(95) < 400ms` | `p(95) = 66.82ms` (média: `56.54ms`) | Aprovado |
| **Ciclo de Catálogo (`product_lifecycle_success`)** | `> 99.00%` | `100.00%` (`232 / 232` ciclos) | Aprovado |

### Conclusão Técnica

- **Desempenho sob concorrência:** A API suportou simultaneamente até 10 VUs no fluxo de navegação/cadastro (`customer_journey_closed_model`) e até 5 RPS constantes no fluxo de escrita/exclusão de catálogo (`catalog_throughput_open_model`) mantendo o percentil 95 de resposta em **53.7ms** (mais de 7 vezes abaixo do teto de 400ms).
- **Integridade de dados:** Foram registrados **115 novos usuários** sem colisões de e-mail e executados **232 ciclos completos** de CRUD de produtos (`POST` -> `PATCH` -> `DELETE`) com 100% de sucesso.