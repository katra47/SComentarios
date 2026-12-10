import { useRef, useState } from "react";
import { Card, Button, Table, Alert, Badge } from "react-bootstrap";
import { leerTxt } from "../utils/parseTxt";
import { calcularResumen } from "../utils/indicadores";
import { listarBrigadas } from "../services/brigadasService";
import { guardarCarga } from "../services/cargasService";
import { REGIONES } from "../utils/importExcel";

export default function CargaTxt({ onGuardada }) {
  const input = useRef(null);
  const [nombre, setNombre] = useState("");
  const [datos, setDatos] = useState(null); // { ordenes, info, resumen }
  const [mensaje, setMensaje] = useState(null);
  const [procesando, setProcesando] = useState(false);

  const elegir = async (e) => {
    const archivo = e.target.files[0];
    e.target.value = "";
    if (!archivo) return;
    setProcesando(true);
    setMensaje(null);
    setDatos(null);
    try {
      const { ordenes, info, errores } = await leerTxt(archivo);
      if (ordenes.length === 0) {
        setMensaje({
          tipo: "danger",
          texto: errores.join(" ") || "No se encontraron órdenes.",
        });
      } else {
        const brigadas = await listarBrigadas();
        if (brigadas.length === 0) {
          setMensaje({
            tipo: "warning",
            texto: "El catálogo de brigadas está vacío. Impórtalo primero en Brigadas.",
          });
        }
        setNombre(archivo.name);
        setDatos({ ordenes, info, resumen: calcularResumen(ordenes, brigadas) });
        if (errores.length) setMensaje({ tipo: "warning", texto: errores.join(" ") });
      }
    } catch (err) {
      setMensaje({ tipo: "danger", texto: `Error al leer el archivo: ${err.message}` });
    }
    setProcesando(false);
  };

  const guardar = async () => {
    setProcesando(true);
    try {
      const id = await guardarCarga({
        nombreArchivo: nombre,
        ordenes: datos.ordenes,
        resumen: datos.resumen,
      });
      setDatos(null);
      setMensaje({ tipo: "success", texto: "Informe del día guardado o actualizado correctamente." });
      onGuardada?.(id);
    } catch (err) {
      setMensaje({ tipo: "danger", texto: `No se pudo guardar: ${err.message}` });
    }
    setProcesando(false);
  };

  const sinCat = datos ? Object.values(datos.resumen.sinCatalogo) : [];

  return (
    <Card className="mb-4">
      <Card.Body>
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div>
            <Card.Title className="mb-0">Cargar informe de órdenes</Card.Title>
            <small className="text-muted">Archivo TXT (Informe_Ordenes)</small>
          </div>
          <div>
            <input ref={input} type="file" accept=".txt" hidden onChange={elegir} />
            <Button disabled={procesando} onClick={() => input.current.click()}>
              {procesando ? "Procesando..." : "Seleccionar TXT"}
            </Button>
          </div>
        </div>

        {mensaje && (
          <Alert
            className="mt-3 mb-0"
            variant={mensaje.tipo}
            dismissible
            onClose={() => setMensaje(null)}
          >
            {mensaje.texto}
          </Alert>
        )}

        {datos && (
          <div className="mt-3">
            <p className="mb-2">
              <strong>{nombre}</strong>: {datos.info.filasLeidas} filas leídas,{" "}
              <Badge bg="secondary">
                {datos.info.duplicadas} repetidas descartadas
              </Badge>{" "}
              <Badge bg="dark">{datos.info.unicas} órdenes únicas</Badge>
            </p>

            <Table size="sm" bordered responsive className="mb-3 text-center align-middle">
              <thead className="table-light">
                <tr>
                  <th>Región</th>
                  <th>Total</th>
                  <th>Resueltas</th>
                  <th>Pendientes</th>
                  <th>Anuladas</th>
                  <th>Cumplimiento</th>
                </tr>
              </thead>
              <tbody>
                {REGIONES.map((r) => {
                  const x = datos.resumen.regiones[r];
                  return (
                    <tr key={r}>
                      <td className="fw-semibold">{r}</td>
                      <td>{x.total}</td>
                      <td>{x.resueltas}</td>
                      <td>{x.pendientes}</td>
                      <td>{x.anuladas}</td>
                      <td>{x.cumplimiento}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>

            {sinCat.length > 0 && (
              <Alert variant="warning">
                <strong>
                  {sinCat.length} unidades del TXT no están en el catálogo
                </strong>{" "}
                (no se suman a ninguna región):{" "}
                {sinCat
                  .slice(0, 8)
                  .map((u) => `${u.unidadOperativa} (${u.total})`)
                  .join(", ")}
                {sinCat.length > 8 && " ..."}
              </Alert>
            )}

            <div className="d-flex gap-2">
              <Button variant="success" disabled={procesando} onClick={guardar}>
                Guardar carga
              </Button>
              <Button variant="light" onClick={() => setDatos(null)}>
                Descartar
              </Button>
            </div>
          </div>
        )}
      </Card.Body>
    </Card>
  );
}