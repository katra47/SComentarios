import { idDesdeUnidad } from "../services/brigadasService";
import { REGIONES } from "./importExcel";

const vacio = () => ({ total: 0, resueltas: 0, pendientes: 0, anuladas: 0 });

const sumar = (acc, estado) => {
  acc.total++;
  if (estado === "resuelta") acc.resueltas++;
  else if (estado === "anulada") acc.anuladas++;
  else acc.pendientes++;
};

// % de cumplimiento = resueltas / (total - anuladas)
export const cumplimiento = (c) => {
  const base = c.total - c.anuladas;
  return base > 0 ? Math.round((c.resueltas / base) * 1000) / 10 : 0;
};

export function calcularResumen(ordenes, brigadas) {
  const catalogo = new Map(brigadas.map((b) => [idDesdeUnidad(b.unidadOperativa), b]));
  const totales = vacio();
  const regiones = {};
  REGIONES.forEach((r) => (regiones[r] = vacio()));
  const porBrigada = {};
  const sinCatalogo = {};

  ordenes.forEach((o) => {
    sumar(totales, o.estado);
    const id = idDesdeUnidad(o.unidad);
    const b = catalogo.get(id);

    if (!b) {
      if (!sinCatalogo[id]) {
        sinCatalogo[id] = { unidadOperativa: o.unidad, regionTxt: o.regionTxt, ...vacio() };
      }
      sumar(sinCatalogo[id], o.estado);
      return;
    }

    if (!porBrigada[id]) {
      porBrigada[id] = {
        unidadOperativa: b.unidadOperativa,
        ut: b.ut || "",
        utNombre: b.utNombre || "",
        responsable: b.responsable || "",
        supervisor: b.supervisor || "",
        region: b.region,
        ...vacio(),
      };
    }
    sumar(porBrigada[id], o.estado);
    if (regiones[b.region]) sumar(regiones[b.region], o.estado);
  });

  Object.values(porBrigada).forEach((b) => (b.cumplimiento = cumplimiento(b)));
  Object.values(regiones).forEach((r) => (r.cumplimiento = cumplimiento(r)));
  totales.cumplimiento = cumplimiento(totales);

  return { totales, regiones, porBrigada, sinCatalogo };
}