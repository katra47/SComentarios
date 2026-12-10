import { ref, update, onValue, get } from "firebase/database";
import { db } from "../firebase/config";

// La fecha de la carga corresponde al día calendario de Guatemala.
function diaCarga(fecha) {
  const d = new Date(fecha);
  if (!Number.isFinite(d.getTime())) return null;
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Guatemala", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(d);
  const parte = (tipo) => partes.find(p => p.type === tipo).value;
  return [parte("year"), parte("month"), parte("day")].join("-");
}

export async function guardarCarga({ nombreArchivo, ordenes, resumen }) {
  const ahora = new Date();
  const fecha = ahora.toISOString();
  const dia = diaCarga(ahora);
  const idDiario = dia;
  const snap = await get(ref(db, "cargasIndex"));
  const existentes = snap.val() || {};
  // Reutiliza también las cargas anteriores que usaban identificadores aleatorios.
  const anteriores = Object.entries(existentes)
    .filter(([, carga]) => carga.dia === dia || diaCarga(carga.fecha) === dia)
    .sort(([idA, a], [idB, b]) => String(b.fecha).localeCompare(String(a.fecha)) || idA.localeCompare(idB));
  const id = existentes[idDiario] ? idDiario : anteriores[0]?.[0] || idDiario;
  const detalle = {};
  ordenes.forEach((o) => { detalle[o.numero] = o; });

  await update(ref(db), {
    [`cargasIndex/${id}`]: {
      fecha,
      dia,
      nombreArchivo,
      totales: resumen.totales,
    },
    [`cargas/${id}`]: resumen,
    [`ordenes/${id}`]: detalle,
  });
  return id;
}

// Lista de cargas (más reciente primero), en tiempo real
export function suscribirCargas(onDatos, onError) {
  return onValue(
    ref(db, "cargasIndex"),
    (snap) => {
      const obj = snap.val() || {};
      onDatos(
        Object.entries(obj)
          .map(([id, d]) => ({ id, ...d }))
          .sort((a, b) => b.fecha.localeCompare(a.fecha))
      );
    },
    onError
  );
}

// Resumen de una carga, en tiempo real
export function suscribirResumen(id, onDatos, onError) {
  return onValue(ref(db, `cargas/${id}`), (snap) => onDatos(snap.val()), onError);
}

export async function eliminarCarga(id) {
  await update(ref(db), {
    [`cargasIndex/${id}`]: null,
    [`cargas/${id}`]: null,
    [`ordenes/${id}`]: null,
  });
}
// Lectura única del detalle de órdenes de una carga
export async function obtenerOrdenes(cargaId) {
  const snap = await get(ref(db, `ordenes/${cargaId}`));
  const obj = snap.val() || {};
  return Object.values(obj);
}
// Mantiene el detalle actualizado cuando el mismo informe diario se reemplaza.
export function suscribirOrdenes(id, onDatos, onError) {
  return onValue(ref(db, `ordenes/${id}`), (snap) => onDatos(Object.values(snap.val() || {})), onError);
}
