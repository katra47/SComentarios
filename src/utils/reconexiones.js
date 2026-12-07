const DIA = 86400000;

function fechaCalendario(valor) {
  const s = String(valor || "").trim();
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?=$|[ T])/);
  let y, mes, d;
  if (m) {
    [, y, mes, d] = m.map(Number);
  } else {
    m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?=$|[ T])/);
    if (!m) return null;
    [, d, mes, y] = m.map(Number);
  }
  const fecha = new Date(Date.UTC(y, mes - 1, d));
  if (fecha.getUTCFullYear() !== y || fecha.getUTCMonth() !== mes - 1 || fecha.getUTCDate() !== d) return null;
  return fecha.getTime();
}

const ACTIVIDADES_RECONEXION = new Set([
  "rec bornera brigada b",
  "rec en poste brigada b",
  "rec retiro acom conc brig b",
  "reconexion ap consumos fijos",
  "reconexion preco",
]);

export function esReconexion(orden) {
  const tipo = String(orden.tipo || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return ACTIVIDADES_RECONEXION.has(tipo.replace(/[^a-z0-9]+/g, " ").trim());
}

export function diasGestion(orden, ahora = new Date()) {
  if (!esReconexion(orden)) return "";
  const creacion = fechaCalendario(orden.fechaCreacion);
  if (creacion === null) return "Sin fecha";
  const hoy = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Guatemala", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(ahora);
  const parte = (tipo) => Number(hoy.find((p) => p.type === tipo).value);
  const actual = Date.UTC(parte("year"), parte("month") - 1, parte("day"));
  return Math.floor((actual - creacion) / DIA);
}

