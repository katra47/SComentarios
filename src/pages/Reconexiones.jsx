import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { Alert, Badge, Button, Card, Col, Form, Row, Spinner, Table } from "react-bootstrap";
import { suscribirOrdenes, suscribirResumen } from "../services/cargasService";
import { idDesdeUnidad } from "../services/brigadasService";
import { diasGestion, esReconexion } from "../utils/reconexiones";
import "./Reconexiones.css";

const ordenar = (a, b) => (typeof b.dias === "number" ? b.dias : -Infinity) > (typeof a.dias === "number" ? a.dias : -Infinity) ? 1 :
  (typeof b.dias === "number" ? b.dias : -Infinity) < (typeof a.dias === "number" ? a.dias : -Infinity) ? -1 : String(a.numero).localeCompare(String(b.numero));
const normalizar = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

function DiasBadge({ dias }) {
  const color = typeof dias !== "number" || dias < 0 ? "secondary" : dias >= 4 ? "danger" : dias === 3 ? "orange" : dias === 2 ? "warning" : "success";
  return <Badge bg={color === "orange" ? "warning" : color} className={color === "orange" ? "reconexiones-dia-naranja" : undefined} text={color === "warning" ? "dark" : undefined}>{dias}</Badge>;
}

export default function Reconexiones() {
  const { codigo } = useParams();
  const [params] = useSearchParams();
  const cargaId = params.get("carga");
  const [datos, setDatos] = useState(null);
  const [resumen, setResumen] = useState(null);
  const [error, setError] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [ocultos, setOcultos] = useState({});
  const [intento, setIntento] = useState(0);
  const [ahora, setAhora] = useState(() => new Date());
  const clave = JSON.stringify([cargaId, intento]);
  const estaOculto = (...partes) => ocultos[JSON.stringify([codigo, cargaId, ...partes])] ?? true;
  const alternar = (...partes) => {
    const id = JSON.stringify([codigo, cargaId, ...partes]);
    setOcultos(prev => ({ ...prev, [id]: !(prev[id] ?? true) }));
  };
  const volver = `/region/${codigo}${cargaId ? "?" + new URLSearchParams({ carga: cargaId }) : ""}`;

  useEffect(() => {
    const timer = setInterval(() => setAhora(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!cargaId || !["COR", "NORI", "PET"].includes(codigo)) return;
    let vigente = true;
    const fallo = (e) => { if (vigente) setError({ clave, mensaje: e.message }); };
    const cancelar = suscribirResumen(cargaId, (valor) => {
      if (vigente) setResumen({ clave, valor });
    }, fallo);
    const cancelarOrdenes = suscribirOrdenes(cargaId, (valor) => {
      if (vigente) setDatos({ clave, valor });
    }, fallo);
    return () => { vigente = false; cancelar(); cancelarOrdenes(); };
  }, [cargaId, codigo, clave]);

  const lista = useMemo(() => {
    if (datos?.clave !== clave || resumen?.clave !== clave || !resumen.valor) return [];
    const brigadas = resumen.valor.porBrigada || {};
    return datos.valor.flatMap((o) => {
      const b = brigadas[idDesdeUnidad(o.unidad)];
      if (!b || b.region !== codigo || o.estado !== "pendiente" || !esReconexion(o)) return [];
      if (["cerrada", "cerrado", "anulada", "anulado", "cancelada", "cancelado"].includes(normalizar(o.estadoOriginal))) return [];
      return [{ ...o, supervisor: b.supervisor || "Sin supervisor", responsable: b.responsable || "", brigadaId: idDesdeUnidad(o.unidad), unidad: b.unidadOperativa || o.unidad, dias: diasGestion(o, ahora) }];
    }).sort(ordenar);
  }, [datos, resumen, clave, codigo, ahora]);

  const grupos = useMemo(() => {
    const q = normalizar(busqueda);
    const mapa = new Map();
    for (const o of lista) {
      if (q && !normalizar([o.numero, o.unidad, o.localidad, o.supervisor, o.responsable, o.tipo, o.estadoOriginal].join(" ")).includes(q)) continue;
      if (!mapa.has(o.supervisor)) mapa.set(o.supervisor, new Map());
      const brigadas = mapa.get(o.supervisor);
      if (!brigadas.has(o.brigadaId)) brigadas.set(o.brigadaId, { id: o.brigadaId, unidad: o.unidad, responsable: o.responsable, ordenes: [] });
      brigadas.get(o.brigadaId).ordenes.push(o);
    }
    return [...mapa.entries()].sort(([a], [b]) => a.localeCompare(b, "es")).map(([supervisor, brigadas]) => [supervisor, [...brigadas.values()].sort((a, b) => {
      const maxA = typeof a.ordenes[0].dias === "number" ? a.ordenes[0].dias : -Infinity;
      const maxB = typeof b.ordenes[0].dias === "number" ? b.ordenes[0].dias : -Infinity;
      return (maxB > maxA ? 1 : maxB < maxA ? -1 : 0) || a.unidad.localeCompare(b.unidad, "es");
    })]);
  }, [lista, busqueda]);

  if (!["COR", "NORI", "PET"].includes(codigo)) return <Navigate to="/" replace />;
  if (!cargaId) return <Navigate to={volver} replace />;
  const listo = datos?.clave === clave && resumen?.clave === clave;
  const errorActual = error?.clave === clave ? error.mensaje : null;
  const diasValidos = lista.filter((o) => typeof o.dias === "number");
  const indicadores = [
    ["Total pendientes", lista.length, "warning"],
    ["Mayor antigüedad", diasValidos.length ? Math.max(...diasValidos.map(o => o.dias)) + " días" : "—", "danger"],
    ["Brigadas", new Set(lista.map(o => o.brigadaId)).size, "primary"],
  ];
  return (
    <section className="reconexiones-panel">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <h1 className="h3 fw-bold mb-0">Reconexiones pendientes <Badge bg="dark">{codigo}</Badge></h1>
        <Button as={Link} to={volver} variant="outline-secondary">← Volver al panel</Button>
      </div>
      {errorActual ? <Alert variant="danger">{errorActual} <Button size="sm" variant="outline-danger" onClick={() => setIntento(n => n + 1)}>Reintentar</Button></Alert> :
        !listo ? <div className="text-center py-5"><Spinner /></div> :
        !resumen.valor ? <Alert variant="warning">El informe seleccionado no está disponible.</Alert> : <>
          <Row className="g-3 mb-3">
            {indicadores.map(([titulo, valor, color]) => <Col xs={12} sm={4} key={titulo}>
              <Card className={`h-100 text-center shadow-sm border-0 border-start border-4 border-${color}`}>
                <Card.Body><Card.Subtitle className="text-muted mb-2">{titulo}</Card.Subtitle><Card.Title className={`h2 fw-bold text-${color} mb-0`}>{valor}</Card.Title></Card.Body>
              </Card>
            </Col>)}
          </Row>
          <Form.Control className="mb-3" value={busqueda} onChange={e => setBusqueda(e.target.value)} placeholder="Buscar orden, brigada, localidad, tipo de trabajo o supervisor..." aria-label="Buscar reconexiones" />
          {!grupos.length && <Alert variant="info">{lista.length ? "No hay resultados para la búsqueda." : "No hay reconexiones pendientes en esta región."}</Alert>}
          {grupos.map(([supervisor, brigadas]) => <Card key={supervisor} className="mb-3 shadow-sm border-0">
            <Card.Header className="p-0 reconexiones-supervisor">
              <button type="button" className="reconexiones-toggle d-flex flex-wrap align-items-center gap-2" aria-expanded={!estaOculto("supervisor", supervisor)} onClick={() => alternar("supervisor", supervisor)}>
                <span aria-hidden="true">{estaOculto("supervisor", supervisor) ? "▸" : "▾"}</span>
                <strong>Supervisor: {supervisor}</strong>
                <small>{brigadas.reduce((n, b) => n + b.ordenes.length, 0)} reconexiones · {brigadas.length} brigadas</small>
              </button>
            </Card.Header>
            {!estaOculto("supervisor", supervisor) && <Card.Body className="p-2 p-md-3">
            {brigadas.map(b => <Card key={b.id} className="mb-3">
              <Card.Header className="p-0">
                <button type="button" className="reconexiones-toggle reconexiones-brigada d-flex flex-wrap align-items-center gap-2" aria-expanded={!estaOculto("brigada", supervisor, b.id)} onClick={() => alternar("brigada", supervisor, b.id)}>
                  <span aria-hidden="true">{estaOculto("brigada", supervisor, b.id) ? "▸" : "▾"}</span>
                  <span className="text-start flex-grow-1"><strong>{b.unidad}</strong><span className="d-block small text-muted">{b.responsable || "Sin responsable"}</span></span>
                  <span className="reconexiones-dias d-flex flex-wrap gap-1" aria-label="Días de gestión de las órdenes">
                    {b.ordenes.map((o, i) => <span key={i} title={`Orden ${o.numero}: ${o.dias}`}><DiasBadge dias={o.dias} /></span>)}
                  </span>
                  <small className="text-muted ms-auto">{b.ordenes.length} órdenes</small>
                </button>
              </Card.Header>
            {!estaOculto("brigada", supervisor, b.id) && <Table responsive hover striped className="mb-0 align-middle reconexiones-tabla">
              <thead className="table-light"><tr><th>No. Orden</th><th>Unidad op.</th><th>Tipo de trabajo</th><th>Localidad</th><th>Días gestión</th><th>Estado</th></tr></thead>
              <tbody>{b.ordenes.map(o => <tr key={o.numero}>
                <td data-label="No. Orden">{o.numero}</td>
                <td data-label="Unidad op.">{o.unidad}</td>
                <td data-label="Tipo de trabajo">{o.tipo || "—"}</td>
                <td data-label="Localidad">{o.localidad || "—"}</td>
                <td data-label="Días gestión"><DiasBadge dias={o.dias} /></td>
                <td data-label="Estado">{o.estadoOriginal || "—"}</td>
              </tr>)}</tbody>
            </Table>}
            </Card>)}
            </Card.Body>}
          </Card>)}
        </>}
    </section>
  );
}
