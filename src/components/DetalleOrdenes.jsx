import { Table, Row, Col, Alert, Spinner } from "react-bootstrap";
import "./DetalleOrdenes.css";

import { diasGestion } from "../utils/reconexiones";

function hora(orden) {
  for (const valor of [orden.horaLegalizacion, orden.fechaHoraLegalizacion, orden.fechaLegalizacion]) {
    const s = String(valor || "");
    const m = s.match(/(?:^|[ T])(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(a\.?\s*m\.?|p\.?\s*m\.?)?/i);
    if (!m) continue;
    let h = Number(m[1]);
    const min = Number(m[2]), sec = Number(m[3] || 0);
    if (m[4]) {
      if (h < 1 || h > 12) continue;
      h = h % 12 + (/^p/i.test(m[4]) ? 12 : 0);
    }
    if (h > 23 || min > 59 || sec > 59) continue;
    return { segundos: h * 3600 + min * 60 + sec, texto: `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}` };
  }
  return { segundos: -1, texto: "—" };
}

export default function DetalleOrdenes({ ordenes, cargando, error, reintentar }) {
  if (error) return <Alert variant="danger" className="mb-0">{error} <button type="button" className="btn btn-sm btn-outline-danger" onClick={reintentar}>Reintentar</button></Alert>;
  if (cargando || !ordenes) return <div className="text-center py-3"><Spinner size="sm" /> Cargando órdenes...</div>;
  const legalizadas = ordenes.filter((o) => o.estado === "resuelta")
    .map((o) => ({ ...o, hora: hora(o) }))
    .sort((a, b) => b.hora.segundos - a.hora.segundos);
  const pendientes = ordenes.filter((o) => o.estado === "pendiente");
  return (
    <div className="detalle-ordenes p-2 p-md-3 bg-white">
      {ordenes.some((o) => !Object.hasOwn(o, "localidad") || (o.estado === "resuelta" && !Object.hasOwn(o, "fechaHoraLegalizacion"))) && (
        <Alert variant="info" className="py-2 small">Esta carga antigua puede no incluir localidad u hora de legalización. Vuelve a importar el TXT original para recuperar esos campos.</Alert>
      )}
      <Row className="g-3">
        <Col xs={12} xxl={6}>
          <h6 className="text-success fw-bold">Órdenes legalizadas ({legalizadas.length})</h6>
          <Table responsive bordered size="sm" className="small mb-0 detalle-ordenes-tabla">
            <thead className="table-success"><tr><th>No Orden</th><th>Tipo de trabajo</th><th>Hora de Legalización</th><th>Localidad</th><th>Causal</th></tr></thead>
            <tbody>
              {legalizadas.map((o) => <tr key={o.numero}><td data-label="No Orden">{o.numero}</td><td data-label="Tipo de trabajo">{o.tipo || "—"}</td><td data-label="Hora de legalización">{o.hora.texto}</td><td data-label="Localidad">{o.localidad || "—"}</td><td data-label="Causal">{o.causal || "—"}</td></tr>)}
              {!legalizadas.length && <tr><td colSpan={5} className="text-muted text-center">Sin órdenes legalizadas</td></tr>}
            </tbody>
          </Table>
        </Col>
        <Col xs={12} xxl={6}>
          <h6 className="text-warning-emphasis fw-bold">Órdenes pendientes de legalizar ({pendientes.length})</h6>
          <Table responsive bordered size="sm" className="small mb-0 detalle-ordenes-tabla">
            <thead className="table-warning"><tr><th>No Orden</th><th>Tipo de trabajo</th><th>Días gestión</th><th>Localidad</th><th>Estado</th></tr></thead>
            <tbody>
              {pendientes.map((o) => <tr key={o.numero}><td data-label="No Orden">{o.numero}</td><td data-label="Tipo de trabajo">{o.tipo || "—"}</td><td data-label="Días gestión">{diasGestion(o)}</td><td data-label="Localidad">{o.localidad || "—"}</td><td data-label="Estado">{o.estadoOriginal || "—"}</td></tr>)}
              {!pendientes.length && <tr><td colSpan={5} className="text-muted text-center">Sin órdenes pendientes</td></tr>}
            </tbody>
          </Table>
        </Col>
      </Row>
    </div>
  );
}
