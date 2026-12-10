import { ref, onValue, get, set, update, remove } from "firebase/database";
import { db } from "../firebase/config";
import { generarUtNombre } from "../utils/importExcel";

const RUTA = "brigadas";

// Realtime Database no permite . $ # [ ] / en las claves
export const idDesdeUnidad = (unidad) =>
  String(unidad)
    .trim()
    .toUpperCase()
    .replace(/[.$#\[\]\/\s]+/g, "_");

const aLista = (snap) => {
  const obj = snap.val() || {};
  return Object.entries(obj)
    .map(([id, datos]) => ({ id, ...datos, utNombre: generarUtNombre(datos.ut, datos.responsable) }))
    .sort((a, b) =>
      String(a.unidadOperativa || "").localeCompare(String(b.unidadOperativa || ""))
    );
};

// Lectura única (la usaremos para el cruce con el TXT)
export async function listarBrigadas() {
  return aLista(await get(ref(db, RUTA)));
}

// Tiempo real. Devuelve la función para cancelar la suscripción.
export function suscribirBrigadas(onDatos, onError) {
  return onValue(ref(db, RUTA), (snap) => onDatos(aLista(snap)), onError);
}

export async function guardarBrigada(brigada) {
  const id = idDesdeUnidad(brigada.unidadOperativa);
  const datos = { ...brigada, unidadOperativa: brigada.unidadOperativa.trim(), utNombre: generarUtNombre(brigada.ut, brigada.responsable) };
  delete datos.id;
  await update(ref(db, `${RUTA}/${id}`), datos);
  return id;
}

export async function eliminarBrigada(id) {
  await remove(ref(db, `${RUTA}/${id}`));
}

// Una sola escritura para todo el Excel
export async function importarBrigadas(lista) {
  const cambios = {};
  lista.forEach((b) => {
    cambios[idDesdeUnidad(b.unidadOperativa)] = { ...b, utNombre: generarUtNombre(b.ut, b.responsable) };
  });
  await update(ref(db, RUTA), cambios);
  return lista.length;
}