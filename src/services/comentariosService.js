import { ref, onValue, set, remove } from "firebase/database";
import { db } from "../firebase/config";

export function suscribirComentarios(onDatos, onError) {
  const nodo = ref(db, "comentarios");
  return onValue(nodo, (snap) => onDatos(snap.val() || {}), onError);
}

export async function guardarComentario(brigadaId, texto, autor) {
  const nodo = ref(db, `comentarios/${brigadaId}`);
  const limpio = texto.trim();

  // Comentario vacío = borrarlo
  if (!limpio) {
    await remove(nodo);
    return;
  }

  await set(nodo, {
    texto: limpio,
    autor: autor.trim(),
    fecha: new Date().toISOString(),
  });
}