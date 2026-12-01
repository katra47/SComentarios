import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Table, Button, Badge, Alert, Spinner } from "react-bootstrap";
import { suscribirCargas, eliminarCarga } from "../services/cargasService";

export default function Historial() {
  const [cargas, setCargas] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    return suscribirCargas(setCargas, (e) => setError(e.message));
  }, []);

  const borrar = async (c) => {
    const texto = `¿Eliminar la carga "${c.nombreArchivo}"? Se borran sus órdenes e indicadores.`;
    if (!window.confirm(texto)) return;
    try {
      await eliminarCarga(c.id);
    } catch (err) {
      setError(`No se pudo eliminar: ${err.message}`);
    }
  };

  return (
    <>
      <h1 className="h3 fw-bold mb-3">
        Historial de cargas{" "}
        {cargas && <Badge bg="dark" pill>{cargas.length}</Badge>}
      </h1>

      {error && (
        <Alert variant="danger" dismissible onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Table striped hover responsive className="bg-white shadow-sm align-middle small mb-0">
        <thead className="table-primary">
          <tr>
            <th>Fecha</th>
            <th>Archivo</th>
            <th className="text-center">Órdenes</th>
            <th className="text-center">Resueltas</th>
            <th className="text-center">Pendientes</th>
            <th className="text-center">Anuladas</th>
            <th className="text-center">Cumpl.</th>
            <th>Ver</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {cargas === null ? (
            <tr>
              <td colSpan={9} className="text-center py-4"><Spinner size="sm" /></td>
            </tr>
          ) : cargas.length === 0 ? (
            <tr>
              <td colSpan={9} className="text-center text-muted py-4">
                Aún no hay cargas guardadas.
              </td>
            </tr>
          ) : (
            cargas.map((c) => (
              <tr key={c.id}>
                <td className="text-nowrap">{new Date(c.fecha).toLocaleString()}</td>
                <td>{c.nombreArchivo}</td>
                <td className="text-center">{c.totales.total}</td>
                <td className="text-center">{c.totales.resueltas}</td>
                <td className="text-center">{c.totales.pendientes}</td>
                <td className="text-center">{c.totales.anuladas}</td>
                <td className="text-center">{c.totales.cumplimiento}%</td>
                <td className="text-nowrap">
                  {["COR", "NORI", "PET"].map((r) => (
                    <Button
                      key={r}
                      as={Link}
                      to={`/region/${r}?carga=${c.id}`}
                      size="sm"
                      variant="outline-primary"
                      className="me-1"
                    >
                      {r}
                    </Button>
                  ))}
                </td>
                <td className="text-end">
                  <Button size="sm" variant="outline-danger" onClick={() => borrar(c)}>
                    Eliminar
                  </Button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </Table>
    </>
  );
}