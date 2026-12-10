import * as XLSX from "xlsx";

export const REGIONES = ["COR", "NORI", "PET"];

export function generarUtNombre(ut, responsable) {
  return [ut, responsable].map(v => String(v ?? "").trim()).filter(Boolean).join("-");
}

export function descargarExcelBrigadas(brigadas, region = "") {
  const encabezados = ["Unidad operativa", "UT", "UT-Nombre", "Responsable", "Supervisor", "Región"];
  const filas = brigadas.map(b => [
    b.unidadOperativa ?? "", String(b.ut ?? ""), generarUtNombre(b.ut, b.responsable),
    b.responsable ?? "", b.supervisor ?? "", b.region ?? "",
  ]);
  const hoja = XLSX.utils.aoa_to_sheet([encabezados, ...filas]);
  hoja["!cols"] = [25, 12, 42, 36, 24, 12].map(wch => ({ wch }));
  hoja["!autofilter"] = { ref: hoja["!ref"] };
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hoja, "Brigadas");
  XLSX.writeFile(libro, `Brigadas_${region || "Todas"}_${new Date().toLocaleDateString("sv-SE", { timeZone: "America/Guatemala" })}.xlsx`);
}

// Quita tildes, espacios y símbolos: "UT-Nombre" -> "utnombre"
function norm(texto) {
  return String(texto)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

const MAPA = {
  unidadoperativa: "unidadOperativa",
  ut: "ut",
  responsable: "responsable",
  region: "region",
  utnombre: "utNombre",
  super: "supervisor",
  supervisor: "supervisor",
};

export async function leerExcelBrigadas(archivo) {
  const buffer = await archivo.arrayBuffer();
  const libro = XLSX.read(buffer);
  const hoja = libro.Sheets[libro.SheetNames[0]];
  const filas = XLSX.utils.sheet_to_json(hoja, { defval: "", raw: false });

  if (filas.length === 0) {
    return { brigadas: [], errores: ["El archivo no tiene filas."] };
  }

  // Verificar que existan las columnas obligatorias
  const encabezados = Object.keys(filas[0]).map(norm);
  const obligatorias = ["unidadoperativa", "region"];
  const faltantes = obligatorias.filter((c) => !encabezados.includes(c));
  if (faltantes.length) {
    return {
      brigadas: [],
      errores: ["Faltan columnas obligatorias: Unidad operativa y/o Region."],
    };
  }

  const brigadas = [];
  const errores = [];
  const vistos = new Set();

  filas.forEach((fila, i) => {
    const b = {
      unidadOperativa: "",
      ut: "",
      responsable: "",
      region: "",
      utNombre: "",
      supervisor: "",
    };

    Object.entries(fila).forEach(([col, valor]) => {
      const campo = MAPA[norm(col)];
      if (campo) b[campo] = String(valor).trim();
    });
    b.region = b.region.toUpperCase();
    b.utNombre = generarUtNombre(b.ut, b.responsable);

    const n = i + 2; // fila en Excel (la 1 es el encabezado)

    if (!b.unidadOperativa) {
      errores.push(`Fila ${n}: sin Unidad operativa.`);
      return;
    }
    if (!REGIONES.includes(b.region)) {
      errores.push(`Fila ${n}: región "${b.region}" no válida (COR, NORI o PET).`);
      return;
    }
    if (vistos.has(b.unidadOperativa.toUpperCase())) {
      errores.push(`Fila ${n}: "${b.unidadOperativa}" está repetida.`);
      return;
    }

    vistos.add(b.unidadOperativa.toUpperCase());
    brigadas.push(b);
  });

  return { brigadas, errores };
}