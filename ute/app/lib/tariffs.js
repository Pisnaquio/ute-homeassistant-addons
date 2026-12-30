'use strict';

// Tarifa Residencial Triple Horario (TRT), en $UYU sin IVA, por fecha de vigencia.
// Para un ajuste nuevo se agrega una entrada al final; las anteriores no se tocan,
// porque los períodos ya facturados se siguen calculando con ellas.
//
// - POTENCIA: 5 kW contratados × POTENCIA_KW.
// - PUNTA_BLEND: mezcla ~64% punta hábil / ~36% no hábil, solo para la columna
//   "Energía est." de la tabla mensual.
// - ALUMBRADO: no es de UTE sino de la intendencia, y no se prorratea. Para 2027
//   se usa el último valor facturado, hasta que haya una factura con el ajuste.
const TARIFAS = [
  {
    desde: '01-01-2026',
    R_PH: 12.034,
    R_PNH: 5.172,
    R_V: 2.443,
    R_L: 5.172,
    PUNTA_BLEND: 9.54,
    POTENCIA_KW: 83.2,
    POTENCIA: 416,
    CARGO_FIJO: 488,
    ALUMBRADO: 326.22
  },
  {
    desde: '01-01-2027',
    R_PH: 12.611,
    R_PNH: 5.354,
    R_V: 2.65,
    R_L: 5.354,
    PUNTA_BLEND: 9.97,
    POTENCIA_KW: 86.7,
    POTENCIA: 433.5,
    CARGO_FIJO: 511.4,
    ALUMBRADO: 339.38
  }
];

// Tarifa que corresponde a un período (fechas DD-MM-YYYY, de lectura a lectura).
//
// Si el período cruza un cambio de tarifa, UTE reparte cada concepto por días:
// en 27/12 → 27/01 van 4 de 31 días a la tarifa vieja (28 al 31) y 27 a la nueva.
// Como el reparto es igual para todos los conceptos, alcanza con promediar precios.
//
// Se inyecta en el navegador con toString(): no puede usar nada externo salvo TARIFAS.
function tarifaParaPeriodo(periodoInicio, periodoFin, tarifas = TARIFAS) {
  const dayNumber = text => {
    const [d, m, y] = String(text || '').split('-').map(Number);
    return Date.UTC(y, (m || 1) - 1, d || 1) / 86400000;
  };
  const start = dayNumber(periodoInicio);
  const end = dayNumber(periodoFin);
  const total = end - start;

  // Última tarifa vigente al cierre; antes de la primera entrada rige la primera.
  let last = 0;
  for (let i = 1; i < tarifas.length; i += 1) {
    if (dayNumber(tarifas[i].desde) <= end) last = i;
  }
  if (!(total > 0)) return { ...tarifas[last], tramos: [{ desde: tarifas[last].desde, dias: 0 }] };

  const tramos = [];
  let hasta = end;
  for (let i = last; i >= 0 && hasta > start; i -= 1) {
    // La lectura de inicio no cuenta como día consumido; la del cierre sí.
    const previo = i === 0 ? start : Math.max(start, dayNumber(tarifas[i].desde) - 1);
    if (hasta > previo) tramos.unshift({ tarifa: tarifas[i], dias: hasta - previo });
    hasta = Math.min(hasta, previo);
  }

  const result = { ...tarifas[last] };
  if (tramos.length > 1) {
    for (const key of ['R_PH', 'R_PNH', 'R_V', 'R_L', 'PUNTA_BLEND', 'POTENCIA_KW', 'POTENCIA', 'CARGO_FIJO']) {
      result[key] = tramos.reduce((sum, t) => sum + t.tarifa[key] * t.dias, 0) / total;
    }
  }
  result.tramos = tramos.map(t => ({ desde: t.tarifa.desde, dias: t.dias }));
  return result;
}

module.exports = { TARIFAS, tarifaParaPeriodo };
