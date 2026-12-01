import { useState } from "react";
import { Button } from "react-bootstrap";
import { descargarRegionExcel } from "../utils/exportRegion";

export default function BotonesDescarga({ codigo, carga, resumen, comentarios, alLimpiar }) {
  const [bajando, setBajando] = useState(false);
  const listo = Boolean(carga && resumen);

  const excel = async () => {
    setBajando(true);
    try {
      await descargarRegionExcel({ codigo, carga, resumen, comentarios });
    } catch (err) {
      window.alert(`No se pudo generar el Excel: ${err.message}`);
    }
    setBajando(false);
  };

  // El PDF se genera con el diálogo de impresión del navegador
  const pdf = () => {
    if (alLimpiar) alLimpiar(); // quita el filtro para imprimir la tabla completa
    const tituloOriginal = document.title;
    const fecha = String(carga.fecha).slice(0, 10);
    document.title = `Control de Cargas ${codigo} ${fecha}`;
    setTimeout(() => {
      window.print();
      document.title = tituloOriginal;
    }, 300);
  };

  return (
    <>
      <div className="d-flex flex-wrap gap-2 no-imprimir">
        <Button variant="success" disabled={!listo || bajando} onClick={excel}>
          {bajando ? "Generando..." : "Descargar Excel"}
        </Button>
        <Button variant="outline-secondary" disabled={!listo} onClick={pdf}>
          Descargar PDF
        </Button>
      </div>

      {listo && (
        <div className="d-none d-print-block w-100">
          <small>
            Región {codigo} | Archivo: {carga.nombreArchivo} | Carga:{" "}
            {new Date(carga.fecha).toLocaleString()}
          </small>
        </div>
      )}
    </>
  );
}