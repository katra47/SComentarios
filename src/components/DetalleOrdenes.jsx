import { Table, Row, Col, Alert, Spinner } from "react-bootstrap";
import "./DetalleOrdenes.css";

const DIA = 86400000;

function fechaCalendario(valor) {
  const s = String(valor || "").trim();
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?=$|[ T])/);
  let y, mes, d;
  if (m) {
    [, y, mes, d] = m.map(Number);
  } else {
    m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?=$|[ T])/);
    if (!m) return null;
    [, d, mes, y] = m.map(Number);
  }
  const fecha = new Date(Date.UTC(y, mes - 1, d));
  if (fecha.getUTCFullYear() !== y || fecha.getUTCMonth() !== mes - 1 || fecha.getUTCDate() !== d) return null;
  return fecha.getTime();
}

const ACTIVIDADES_RECONEXION = new Set([
  "rec bornera brigada b",
  "rec en poste brigada b",
  "rec retiro acom conc brig b",
  "reconexion ap consumos fijos",
  "reconexion preco",
]);

function diasGestion(orden) {
  const tipo = String(orden.tipo || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (!ACTIVIDADES_RECONEXION.has(tipo.replace(/[^a-z0-9]+/g, " ").trim())) return "";
  const creacion = fechaCalendario(orden.fechaCreacion);
  if (creacion === null) return "Sin fecha";
  const hoy = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Guatemala", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const parte = (tipo) => Number(hoy.find((p) => p.type === tipo).value);
  const actual = Date.UTC(parte("year"), parte("month") - 1, parte("day"));
  return Math.floor((actual - creacion) / DIA);
}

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
