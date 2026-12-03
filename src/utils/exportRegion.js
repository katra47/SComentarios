import * as XLSX from "xlsx";
import { cumplimiento } from "./indicadores";
import { listarBrigadas, idDesdeUnidad } from "../services/brigadasService";
import { obtenerOrdenes } from "../services/cargasService";

const SIN_SUP = "Sin supervisor";

function anchoColumnas(filas) {
  if (filas.length === 0) return [];
  return Object.keys(filas[0]).map((clave) => {
    const largo = filas.reduce((max, f) => {
      const valor = f[clave] === undefined ? "" : String(f[clave]);
      return Math.max(max, valor.length);
    }, clave.length);
    return { wch: Math.min(largo + 2, 60) };
  });
}

function hoja(filas, encabezados) {
  const ws = XLSX.utils.json_to_sheet(filas, { header: encabezados });
  ws["!cols"] = anchoColumnas(filas);
  return ws;
}

// Todas las brigadas de la región: las de la carga y las del catálogo
function brigadasDeRegion(codigo, resumen, catalogo) {
  const mapa = {};
  const porBrigada = resumen.porBrigada || {};

  Object.entries(porBrigada).forEach(([id, b]) => {
    if (b.region === codigo) mapa[id] = { id, ...b };
  });

  catalogo.forEach((b) => {
    if (b.region !== codigo) return;
    const id = idDesdeUnidad(b.unidadOperativa);
    if (mapa[id]) return;
    mapa[id] = {
      id,
      unidadOperativa: b.unidadOperativa,
      ut: b.ut || "",
      utNombre: b.utNombre || "",
      responsable: b.responsable || "",
      supervisor: b.supervisor || "",
      region: b.region,
      total: 0,
      resueltas: 0,
      pendientes: 0,
      anuladas: 0,
      cumplimiento: 0,
    };
  });

  const lista = Object.values(mapa).map((b) => ({
    ...b,
    supervisor: b.supervisor || SIN_SUP,
  }));
  lista.sort((a, b) => {
    const porSup = a.supervisor.localeCompare(b.supervisor);
    return porSup || a.unidadOperativa.localeCompare(b.unidadOperativa);
  });
  return lista;
}

const ETIQUETA = { resuelta: "Resuelta", pendiente: "Pendiente", anulada: "Anulada" };

export async function descargarRegionExcel({ codigo, carga, resumen, comentarios }) {
  const catalogo = await listarBrigadas();
  const ordenesTodas = await obtenerOrdenes(carga.id);
  const brigadas = brigadasDeRegion(codigo, resumen, catalogo);
  const porId = {};
  brigadas.forEach((b) => {
    porId[b.id] = b;
  });

  // Hoja 1: resumen de la región
  const vacio = { total: 0, resueltas: 0, pendientes: 0, anuladas: 0, cumplimiento: 0 };
  const r = (resumen.regiones && resumen.regiones[codigo]) || vacio;
  const sinOrdenes = brigadas.filter((b) => b.total === 0).length;
  const hojaResumen = XLSX.utils.aoa_to_sheet([
    ["CONTROL DE CARGAS - Región " + codigo],
    ["Archivo", carga.nombreArchivo],
    ["Fecha de carga", new Date(carga.fecha).toLocaleString()],
    [],
    ["Indicador", "Valor"],
    ["Total de órdenes", r.total],
    ["Resueltas", r.resueltas],
    ["Pendientes", r.pendientes],
    ["Anuladas", r.anuladas],
    ["Cumplimiento %", r.cumplimiento],
    ["Brigadas de la región", brigadas.length],
    ["Brigadas sin órdenes en esta carga", sinOrdenes],
  ]);
  hojaResumen["!cols"] = [{ wch: 34 }, { wch: 40 }];

  // Hoja 2: totales por supervisor
  const sup = {};
  brigadas.forEach((b) => {
    if (!sup[b.supervisor]) {
      sup[b.supervisor] = { brigadas: 0, total: 0, resueltas: 0, pendientes: 0, anuladas: 0 };
    }
    const s = sup[b.supervisor];
    s.brigadas += 1;
    s.total += b.total;
    s.resueltas += b.resueltas;
    s.pendientes += b.pendientes;
    s.anuladas += b.anuladas;
  });
  const filasSup = Object.keys(sup)
    .sort()
    .map((nombre) => {
      const s = sup[nombre];
      return {
        Supervisor: nombre,
        Brigadas: s.brigadas,
        Total: s.total,
        Resueltas: s.resueltas,
        Pendientes: s.pendientes,
        Anuladas: s.anuladas,
        "Cumplimiento %": cumplimiento(s),
      };
    });

  // Hoja 3: tabla completa de brigadas, con comentarios
  const filasBrigadas = brigadas.map((b) => {
    const c = comentarios[b.id] || {};
    return {
      Supervisor: b.supervisor,
      "Unidad operativa": b.unidadOperativa,
      UT: b.ut,
      "UT-Nombre": b.utNombre,
      Responsable: b.responsable,
      Total: b.total,
      Anuladas: b.anuladas,
      Pendientes: b.pendientes,
      Resueltas: b.resueltas,
      "Cumplimiento %": b.cumplimiento,
      Comentario: c.texto || "",
      "Autor del comentario": c.autor || "",
    };
  });

  // Hoja 4: todas las órdenes de la región
  const filasOrdenes = ordenesTodas
    .filter((o) => porId[idDesdeUnidad(o.unidad)])
    .map((o) => {
      const b = porId[idDesdeUnidad(o.unidad)];
      return {
        "No Orden": o.numero,
        Supervisor: b.supervisor,
        "Unidad operativa": o.unidad,
        Responsable: b.responsable,
        Estado: ETIQUETA[o.estado] || o.estado,
        "Estado en el TXT": o.estadoOriginal,
        "Tipo de trabajo": o.tipo,
        Causal: o.causal,
        "Fecha de creación": o.fechaCreacion,
        "Fecha de legalización": o.fechaLegalizacion,
      };
    })
    .sort((a, b) => {
      const porSup = a.Supervisor.localeCompare(b.Supervisor);
      const porUni = a["Unidad operativa"].localeCompare(b["Unidad operativa"]);
      return porSup || porUni;
    });

  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hojaResumen, "Resumen");
  XLSX.utils.book_append_sheet(libro, hoja(filasSup), "Por supervisor");
  XLSX.utils.book_append_sheet(libro, hoja(filasBrigadas), "Brigadas");
  XLSX.utils.book_append_sheet(libro, hoja(filasOrdenes), "Órdenes");

  const fecha = String(carga.fecha).slice(0, 10);
  XLSX.writeFile(libro, `Control_Cargas_${codigo}_${fecha}.xlsx`);
}