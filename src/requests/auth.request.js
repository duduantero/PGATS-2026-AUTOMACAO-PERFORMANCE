import http from 'k6/http';
import { check } from 'k6';
import { usersRegisteredCounter } from '../helpers/metrics.js';

const jsonHeaders = { 'Content-Type': 'application/json' };

export function login(baseUrl, email, password) {
  const payload = JSON.stringify({ email, password });
  const res = http.post(`${baseUrl}/auth/login`, payload, {
    headers: jsonHeaders,
    tags: { name: 'POST /auth/login' },
  });

  check(res, {
    'login status é 200': (r) => r.status === 200,
    'login retornou token JWT': (r) => Boolean(r.json('token')),
  });

  return res.json('token');
}

export function registerUser(baseUrl, userPayload) {
  const res = http.post(`${baseUrl}/auth/register`, JSON.stringify(userPayload), {
    headers: jsonHeaders,
    tags: { name: 'POST /auth/register' },
  });

  const created = check(res, {
    'register status é 201': (r) => r.status === 201,
  });

  if (created) {
    usersRegisteredCounter.add(1);
  }

  // Reaproveita o token se o register já devolver, caso contrário faz login
  return res.json('token') || login(baseUrl, userPayload.email, userPayload.password);
}

export function updateProfile(baseUrl, token, newName) {
  const res = http.patch(
    `${baseUrl}/users/me`,
    JSON.stringify({ name: newName }),
    {
      headers: {
        ...jsonHeaders,
        Authorization: `Bearer ${token}`,
      },
      tags: { name: 'PATCH /users/me' },
    }
  );

  check(res, {
    'update profile status é 200': (r) => r.status === 200,
  });

  return res;
}