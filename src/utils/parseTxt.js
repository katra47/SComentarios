const quitarTildes = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const norm = (s) => quitarTildes(s).toLowerCase().replace(/[^a-z0-9]/g, "");

const COLUMNAS = {
  noorden: "numero",
  unidadoperativa: "unidad",
  estado: "estadoOriginal",
  tipodetrabajo: "tipo",
  causal: "causal",
  fechadecreacion: "fechaCreacion",
  fechadelegalizacion: "fechaLegalizacion",
  idregion: "regionTxt",
  localidad: "localidad",
  primerafechalocalidad: "localidad",
  horadelegalizacion: "horaLegalizacion",
  horalegalizacion: "horaLegalizacion",
};

const ESTADOS = {
  cerrada: "resuelta",
  anulada: "anulada",
  anulado: "anulada",
  cancelada: "anulada",
};

export function clasificarEstado(estado) {
  return ESTADOS[norm(estado)] || "pendiente";
}

function soloFecha(valor) {
  return String(valor || "").trim().split(" ")[0];
}

async function decodificar(archivo) {
  const buf = await archivo.arrayBuffer();
  const utf8 = new TextDecoder("utf-8", { fatal: true });
  try {
    return utf8.decode(buf);
  } catch {
    const win = new TextDecoder("windows-1252");
    return win.decode(buf);
  }
}

export async function leerTxt(archivo) {
  const crudo = await decodificar(archivo);
  const texto = crudo.replace(/^\uFEFF/, "");
  const lineas = texto.split(/\r?\n/).filter((l) => l.trim());

  if (lineas.length < 2) {
    return { ordenes: [], info: null, errores: ["El archivo no tiene datos."] };
  }

  // Detectar columnas por el nombre del encabezado
  const idx = {};
  lineas[0].split("\t").forEach((col, i) => {
    const campo = COLUMNAS[norm(col)];
    if (campo) idx[campo] = i;
  });

  const obligatorias = ["numero", "unidad", "estadoOriginal"];
  const faltan = obligatorias.filter((c) => !(c in idx));
  if (faltan.length) {
    return {
      ordenes: [],
      info: null,
      errores: [
        "No parece el informe de órdenes: faltan las columnas " +
          "No Orden, Unidad Operativa o Estado.",
      ],
    };
  }

  function leer(cols, campo) {
    if (!(campo in idx)) return "";
    const valor = cols[idx[campo]];
    return String(valor === undefined ? "" : valor).trim();
  }

  const porNumero = new Map();
  let filas = 0;
  let sinNumero = 0;

  for (const linea of lineas.slice(1)) {
    const cols = linea.split("\t");
    filas++;

    const numero = leer(cols, "numero");
    if (!numero) {
      sinNumero++;
      continue;
    }

    const estadoOriginal = leer(cols, "estadoOriginal");
    const orden = {
      numero,
      unidad: leer(cols, "unidad"),
      estadoOriginal,
      estado: clasificarEstado(estadoOriginal),
      tipo: leer(cols, "tipo"),
      causal: leer(cols, "causal"),
      fechaCreacion: soloFecha(leer(cols, "fechaCreacion")),
      fechaLegalizacion: soloFecha(leer(cols, "fechaLegalizacion")),
      fechaHoraLegalizacion: leer(cols, "fechaLegalizacion"),
      horaLegalizacion: leer(cols, "horaLegalizacion"),
      localidad: leer(cols, "localidad"),
      regionTxt: leer(cols, "regionTxt"),
    };

    // Si una orden viene repetida, conservar la resuelta
    const previa = porNumero.get(numero);
    const reemplaza =
      !previa || (previa.estado !== "resuelta" && orden.estado === "resuelta");
    if (reemplaza) porNumero.set(numero, orden);
  }

  const ordenes = Array.from(porNumero.values());

  const estados = {};
  ordenes.forEach((o) => {
    estados[o.estadoOriginal] = (estados[o.estadoOriginal] || 0) + 1;
  });

  const errores = [];
  if (sinNumero) {
    errores.push(`${sinNumero} filas sin número de orden fueron omitidas.`);
  }

  return {
    ordenes,
    info: {
      filasLeidas: filas,
      duplicadas: filas - sinNumero - ordenes.length,
      sinNumero,
      unicas: ordenes.length,
      estados,
    },
    errores,
  };
}