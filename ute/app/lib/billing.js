'use strict';

const { getUruguayHolidaySet } = require('./uruguay_holidays');
const { TARIFAS, tarifaParaPeriodo } = require('./tariffs');

function parsePortalDate(text) {
  const [day, month, year] = String(text || '').split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

function formatPortalDate(date) {
  return String(date.getDate()).padStart(2, '0') + '-' +
    String(date.getMonth() + 1).padStart(2, '0') + '-' +
    date.getFullYear();
}

function normalizeHolidaySet(holidays = [], options = {}) {
  const set = options.includeDefaultHolidays === false
    ? new Set()
    : getUruguayHolidaySet();
  for (const holiday of holidays || []) set.add(String(holiday));
  return set;
}

function countBillingDays(periodoInicio, periodoFin, options = {}) {
  const start = parsePortalDate(periodoInicio);
  const end = parsePortalDate(periodoFin);
  const holidaySet = normalizeHolidaySet(options.holidays, options);
  const totDays = Math.max(0, Math.round((end - start) / 86400000));

  let habCount = 0;
  let noHabCount = 0;

  for (let dt = new Date(start); dt < end; dt.setDate(dt.getDate() + 1)) {
    const dow = dt.getDay();
    const isWeekend = dow === 0 || dow === 6;
    const isHoliday = holidaySet.has(formatPortalDate(dt));
    if (isWeekend || isHoliday) noHabCount += 1;
    else habCount += 1;
  }

  return { totDays, habCount, noHabCount };
}

function calcFacturaFromSplit(pHab, pNoHab, vKwh, lKwh, counts = {}, tarifa = TARIFAS[0]) {
  const ePH = pHab * tarifa.R_PH;
  const ePNH = pNoHab * tarifa.R_PNH;
  const eV = vKwh * tarifa.R_V;
  const eL = lKwh * tarifa.R_L;
  const eTotal = ePH + ePNH + eV + eL;
  const gravable = eTotal + tarifa.POTENCIA;
  const iva = gravable * 0.22;
  const total = gravable + iva + tarifa.CARGO_FIJO + tarifa.ALUMBRADO;

  return {
    ...counts,
    pHab,
    pNoHab,
    ePH,
    ePNH,
    eV,
    eL,
    eTotal,
    gravable,
    iva,
    total
  };
}

function calcFactura(pKwh, vKwh, lKwh, periodoInicio, periodoFin, options = {}) {
  const counts = countBillingDays(periodoInicio, periodoFin, options);
  const { totDays, habCount, noHabCount } = counts;

  const pHab = totDays > 0 ? pKwh * (habCount / totDays) : 0;
  const pNoHab = totDays > 0 ? pKwh * (noHabCount / totDays) : 0;
  return calcFacturaFromSplit(pHab, pNoHab, vKwh, lKwh, counts, tarifaParaPeriodo(periodoInicio, periodoFin));
}

module.exports = {
  TARIFAS,
  tarifaParaPeriodo,
  parsePortalDate,
  formatPortalDate,
  countBillingDays,
  calcFactura,
  calcFacturaFromSplit
};
