'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { TARIFAS, tarifaParaPeriodo } = require('../lib/tariffs');
const { calcFactura } = require('../lib/billing');

const near = (actual, expected, margin = 0.01) =>
  assert.ok(Math.abs(actual - expected) <= margin, `${actual} != ${expected}`);
const [T2026, T2027] = TARIFAS;

test('los períodos que cierran en 2026 usan solo la tarifa 2026', () => {
  for (const [start, end] of [['27-02-2026', '27-03-2026'], ['27-11-2026', '27-12-2026'], ['27-12-2026', '31-12-2026']]) {
    const t = tarifaParaPeriodo(start, end);
    for (const key of Object.keys(T2026)) assert.equal(t[key], T2026[key], `${end} ${key}`);
    assert.equal(t.tramos.length, 1);
  }
});

test('los períodos dentro de 2027 usan solo la tarifa 2027', () => {
  const t = tarifaParaPeriodo('27-01-2027', '27-02-2027');
  assert.equal(t.R_PH, 12.611);
  assert.equal(t.R_L, 5.354);
  assert.equal(t.R_V, 2.65);
  assert.equal(t.POTENCIA, 433.5);
  assert.equal(t.CARGO_FIJO, 511.4);
  assert.equal(t.tramos.length, 1);
});

test('el período que cruza el año reparte 4 y 27 días, como la factura de UTE', () => {
  const t = tarifaParaPeriodo('27-12-2026', '27-01-2027');
  assert.deepEqual(t.tramos, [{ desde: '01-01-2026', dias: 4 }, { desde: '01-01-2027', dias: 27 }]);
  near(t.R_V, (2.443 * 4 + 2.65 * 27) / 31, 1e-9);
  near(t.CARGO_FIJO, (488 * 4 + 511.4 * 27) / 31, 1e-9);
  assert.equal(t.ALUMBRADO, T2027.ALUMBRADO);
});

test('la función funciona aislada, como se inyecta en el navegador', () => {
  const isolated = new Function('TARIFAS', `${tarifaParaPeriodo.toString()}; return tarifaParaPeriodo;`)(TARIFAS);
  assert.deepEqual(isolated('27-12-2026', '27-01-2027'), tarifaParaPeriodo('27-12-2026', '27-01-2027'));
});

test('calcFactura aplica la tarifa del período', () => {
  // Febrero 2027: solo valle, para no depender del split de punta.
  near(calcFactura(0, 100, 0, '27-01-2027', '27-02-2027').total, (265 + 433.5) * 1.22 + 511.4 + 339.38);
  near(calcFactura(0, 100, 0, '27-02-2026', '27-03-2026').total, (244.3 + 416) * 1.22 + 488 + 326.22);
});
