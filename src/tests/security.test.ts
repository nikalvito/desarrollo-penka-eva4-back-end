import test from 'node:test';
import assert from 'node:assert/strict';
import { validarEmail, validarPassword, validarPlato } from '../utils/validators';
import { signToken, revocarToken } from '../middleware/auth';

test('valida formato de correo y longitud de contraseña', () => {
  assert.equal(validarEmail('cliente@pnk.cl'), true);
  assert.equal(validarEmail('correo-invalido'), false);
  assert.equal(validarPassword('Segura2026!'), true);
  assert.equal(validarPassword('123'), false);
});

test('rechaza platos con precio negativo o fuera de rango (ASVS 2.2.2)', () => {
  assert.throws(() => validarPlato({ nombre: 'Ceviche', precio: -100, categorias_id: 1 }), /mayor a 0/);
  assert.throws(() => validarPlato({ nombre: 'Ceviche', precio: 5000, puntuacion: 8, categorias_id: 1 }), /entre 0 y 5/);
});

test('firma y revoca tokens JWT correctamente (ASVS V7)', () => {
  const token = signToken({ id: 1, nombre: 'Test', email: 'test@pnk.cl', rol: 'cliente' });
  assert.equal(typeof token, 'string');
  revocarToken(token);
});