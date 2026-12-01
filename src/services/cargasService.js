import { ref, push, update, onValue, get } from "firebase/database";
import { db } from "../firebase/config";

export async function guardarCarga({ nombreArchivo, ordenes, resumen }) {
  const id = push(ref(db, "cargasIndex")).key;
  const detalle = {};
  ordenes.forEach((o) => { detalle[o.numero] = o; });

  await update(ref(db), {
    [`cargasIndex/${id}`]: {
      fecha: new Date().toISOString(),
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