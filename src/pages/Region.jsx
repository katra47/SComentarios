import { Fragment, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import {
  Row, Col, Card, Table, Badge, Button, Form, Modal, Alert, Spinner, ProgressBar,
} from "react-bootstrap";
import { suscribirCargas, suscribirResumen, obtenerOrdenes } from "../services/cargasService";
import { suscribirComentarios, guardarComentario, borrarComentarios } from "../services/comentariosService";
import { cumplimiento } from "../utils/indicadores";
import BotonesDescarga from "../components/BotonesDescarga";
import DetalleOrdenes from "../components/DetalleOrdenes";
import "./Region.css";
import { idDesdeUnidad } from "../services/brigadasService";

const REGIONES_VALIDAS = ["COR", "NORI", "PET"];

function colorCumplimiento(p) {
  if (p >= 80) return "success";
  if (p >= 50) return "warning";
  return "danger";
}

function leerAutor() {
  try {
    return localStorage.getItem("autorComentario") || "";
  } catch {
    return "";
  }
}

export default function Region() {
  const { codigo } = useParams();
  const [params, setParams] = useSearchParams();
  const [cargas, setCargas] = useState(null);
  const [resumen, setResumen] = useState(null);
  const [comentarios, setComentarios] = useState({});
  const [busqueda, setBusqueda] = useState("");
  const [edit, setEdit] = useState(null); // { id, unidad, texto, autor }
  const [guardando, setGuardando] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [confirmarBorrado, setConfirmarBorrado] = useState(null);
  const [error, setError] = useState(null);

  const cargaId = params.get("carga") || (cargas && cargas[0] ? cargas[0].id : null);

  const [abierta, setAbierta] = useState(null);
  const [detalle, setDetalle] = useState(null);
  const [intentoDetalle, setIntentoDetalle] = useState(0);
  const claveCarga = JSON.stringify([codigo, cargaId]);
  const versionCarga = cargas?.find(c => c.id === cargaId)?.fecha ?? null;
  const claveDetalle = JSON.stringify([claveCarga, versionCarga]);
  const expandida = abierta?.clave === claveCarga ? abierta.id : null;
  const detalleActual = detalle?.clave === claveDetalle ? detalle : null;

  useEffect(() => {
    if (!expandida || !cargaId || detalleActual?.datos) return;
    let vigente = true;
    obtenerOrdenes(cargaId).then((ordenes) => {
      if (!vigente) return;
      const datos = new Map();
      for (const o of ordenes) {
        const id = idDesdeUnidad(o.unidad);
        if (!datos.has(id)) datos.set(id, []);
        datos.get(id).push(o);
      }
      setDetalle({ clave: claveDetalle, datos });
    }).catch((err) => {
      if (vigente) setDetalle({ clave: claveDetalle, error: err.message });
    });
    return () => { vigente = false; };
  }, [claveDetalle, cargaId, expandida, intentoDetalle, detalleActual?.datos]);

  const alternarDetalle = (id) => {
    setAbierta(expandida === id ? null : { clave: claveCarga, id });
    if (detalleActual?.error) setDetalle(null);
  };

  const alError = (e) => setError(e.message);

  useEffect(() => suscribirCargas(setCargas, alError), []);
  useEffect(() => suscribirComentarios(setComentarios, alError), []);

  useEffect(() => {
    if (!cargaId) {
      setResumen(null);
      return undefined;
    }
    return suscribirResumen(cargaId, setResumen, alError);
  }, [cargaId]);

  // Brigadas de la región, agrupadas por supervisor
  const grupos = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const mapa = {};
    const porBrigada = (resumen && resumen.porBrigada) || {};

    Object.entries(porBrigada).forEach(([id, b]) => {
      if (b.region !== codigo) return;
      const texto = [b.unidadOperativa, b.utNombre, b.responsable, b.supervisor]
        .join(" ")
        .toLowerCase();
      if (q && !texto.includes(q)) return;

      const sup = b.supervisor || "Sin supervisor";
      if (!mapa[sup]) {
        mapa[sup] = {
          supervisor: sup, brigadas: [],
          total: 0, resueltas: 0, pendientes: 0, anuladas: 0,
        };
      }
      const g = mapa[sup];
      g.brigadas.push({ id, ...b });
      g.total += b.total;
      g.resueltas += b.resueltas;
      g.pendientes += b.pendientes;
      g.anuladas += b.anuladas;
    });

    const lista = Object.values(mapa);
    lista.forEach((g) => {
      g.cumplimiento = cumplimiento(g);
      g.brigadas.sort((a, b) => a.unidadOperativa.localeCompare(b.unidadOperativa));
    });
    return lista.sort((a, b) => a.supervisor.localeCompare(b.supervisor));
  }, [resumen, codigo, busqueda]);

  if (!REGIONES_VALIDAS.includes(codigo)) {
    return <Navigate to="/" replace />;
  }

  const region = resumen && resumen.regiones ? resumen.regiones[codigo] : null;
  const indicadores = [
    { titulo: "Resueltas", valor: region ? region.resueltas : 0, color: "success" },
    { titulo: "Pendientes", valor: region ? region.pendientes : 0, color: "warning" },
    { titulo: "Anuladas", valor: region ? region.anuladas : 0, color: "danger" },
    { titulo: "Cumplimiento", valor: `${region ? region.cumplimiento : 0}%`, color: "primary" },
  ];

  const idsComentarios = Object.entries(resumen?.porBrigada || {})
    .filter(([id, b]) => b.region === codigo && comentarios[id])
    .map(([id]) => id);

  const borrar = async () => {
    if (!confirmarBorrado || borrando) return;
    setBorrando(true);
    setError(null);
    try {
      await borrarComentarios(confirmarBorrado.ids);
      setConfirmarBorrado(null);
    } catch (err) {
      setConfirmarBorrado(null);
      setError(`No se pudieron borrar los comentarios: ${err.message}`);
    } finally {
      setBorrando(false);
    }
  };

  const abrirComentario = (b) => {
    const actual = comentarios[b.id] || {};
    setEdit({
      id: b.id,
      unidad: b.unidadOperativa,
      texto: actual.texto || "",
      autor: actual.autor || leerAutor(),
    });
  };

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    try {
      await guardarComentario(edit.id, edit.texto, edit.autor);
      try {
        localStorage.setItem("autorComentario", edit.autor);
      } catch {
        // sin almacenamiento local: no pasa nada
      }
      setEdit(null);
    } catch (err) {
      setError(`No se pudo guardar el comentario: ${err.message}`);
    }
    setGuardando(false);
  };

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div className="d-flex flex-wrap align-items-center gap-2">
        <h1 className="h3 fw-bold m-0">
          Panel región <Badge bg="dark">{codigo}</Badge>
        </h1>
        {cargas?.length > 0 && (
          <Button
            variant="outline-danger"
            className="no-imprimir"
            disabled={!resumen || idsComentarios.length === 0 || borrando || guardando}
            onClick={() => setConfirmarBorrado({ codigo, ids: idsComentarios })}
          >
            Borrar comentarios
          </Button>
        )}
        </div>
        {cargas && cargas.length > 0 && (
          <div className="d-flex flex-wrap align-items-center gap-2">
          <Form.Select
            style={{ maxWidth: 340 }}
            value={cargaId || ""}
            onChange={(e) => setParams({ carga: e.target.value })}
          >
            {cargas.map((c) => (
              <option key={c.id} value={c.id}>
                {new Date(c.fecha).toLocaleString()} - {c.nombreArchivo}
              </option>
            ))}
          </Form.Select>
          {cargaId && <Button as={Link} to={`/region/${codigo}/reconexiones?${new URLSearchParams({ carga: cargaId })}`} variant="primary" className="no-imprimir">Ver reconexiones</Button>}
          <BotonesDescarga
              codigo={codigo}
              carga={cargas ? cargas.find((c) => c.id === cargaId) : null}
              resumen={resumen}
              comentarios={comentarios} 
              alLimpiar={() => setBusqueda("")}
              /></div>
        )}
      </div>

      {error && (
        <Alert variant="danger" dismissible onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {cargas === null && (
        <div className="text-center py-5"><Spinner /></div>
      )}

      {cargas !== null && cargas.length === 0 && (
        <Alert variant="info">
          Aún no hay cargas. Sube un TXT en Inicio para ver este panel.
        </Alert>
      )}

      {cargaId && (
        <>
          <Row className="g-3 mb-4">
            {indicadores.map(({ titulo, valor, color }) => (
              <Col key={titulo} xs={6} lg={3}>
                <Card className={`text-center h-100 shadow-sm border-0 border-start border-4 border-${color} rounded-3`}>
                  <Card.Body>
                    <Card.Subtitle className="text-body-secondary mb-2 fw-semibold">{titulo}</Card.Subtitle>
                    <Card.Title className={`display-6 fw-bold text-${color} mb-0`}>{valor}</Card.Title>
                  </Card.Body>
                </Card>
              </Col>
            ))}
          </Row>

          <Form.Control
            className="mb-3 shadow-sm"
            placeholder="Buscar por unidad, responsable o supervisor..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />

          {grupos.length === 0 && (
            <Alert variant="secondary">
              No hay brigadas de {codigo} con órdenes en esta carga.
            </Alert>
          )}

          {grupos.map((g) => (
            <Card key={g.supervisor} className="mb-4 shadow-sm border-0 rounded-3 overflow-hidden">
              <Card.Header className="bg-white py-3">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
                  <div>
                    <strong>{g.supervisor}</strong>{" "}
                    <small className="text-muted">
                      {g.brigadas.length} brigadas, {g.total} órdenes
                    </small>
                  </div>
                  <div style={{ minWidth: 180 }}>
                    <ProgressBar
                      now={g.cumplimiento}
                      variant={colorCumplimiento(g.cumplimiento)}
                      label={`${g.cumplimiento}%`}
                    />
                  </div>
                </div>
              </Card.Header>

              <Table hover striped responsive className="mb-0 align-middle small region-brigadas-tabla">
                <colgroup>
                  <col className="region-col-unidad" />
                  <col className="region-col-responsable" />
                  <col className="region-col-total" />
                  <col className="region-col-anuladas" />
                  <col className="region-col-pendientes" />
                  <col className="region-col-resueltas" />
                  <col className="region-col-cumplimiento" />
                  <col className="region-col-comentario" />
                </colgroup>
                <thead className="table-light">
                  <tr>
                    <th>Unidad operativa</th>
                    <th>Responsable</th>
                    <th className="text-center">Total</th>
                    <th className="text-center">Anuladas</th>
                    <th className="text-center">Pendientes</th>
                    <th className="text-center">Resueltas</th>
                    <th className="text-center">Cumpl.</th>
                    <th>Comentario</th>
                  </tr>
                </thead>
                <tbody>
                  {g.brigadas.map((b) => {
                    const c = comentarios[b.id];
                    return (
                      <Fragment key={b.id}>
                      <tr
                        onClick={() => alternarDetalle(b.id)}
                        style={{ cursor: "pointer" }}
                        aria-expanded={expandida === b.id}
                      >
                        <td data-label="Unidad operativa">
                          <button type="button" className="btn btn-link text-reset text-start text-decoration-none p-0 fw-semibold" aria-expanded={expandida === b.id} onClick={(e) => { e.stopPropagation(); alternarDetalle(b.id); }}>
                            {expandida === b.id ? "▾" : "▸"} {b.unidadOperativa}
                          </button>
                        </td>
                        <td data-label="Responsable">{b.responsable}</td>
                        <td data-label="Total" className="text-center">{b.total}</td>
                        <td data-label="Anuladas" className="text-center">{b.anuladas}</td>
                        <td data-label="Pendientes" className="text-center">{b.pendientes}</td>
                        <td data-label="Resueltas" className="text-center fw-bold"><span style={{ color: b.resueltas >= 8 ? "#00a82d" : b.resueltas >= 4 ? "#f07800" : "#ff172e" }}>{b.resueltas}</span></td>
                        <td data-label="Cumplimiento" className="text-center">
                          <Badge bg={colorCumplimiento(b.cumplimiento)}>
                            {b.cumplimiento}%
                          </Badge>
                        </td>
                        <td data-label="Comentario" onClick={(e) => e.stopPropagation()} style={{ cursor: "default" }}>
                          {c ? (
                            <div
                              role="button"
                              onClick={() => abrirComentario(b)}
                              title="Editar comentario"
                            >
                              <div className="small">{c.texto}</div>
                              <small className="text-muted">
                                {c.autor ? `${c.autor}, ` : ""}
                                {new Date(c.fecha).toLocaleDateString()}
                              </small>
                            </div>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline-secondary"
                              onClick={() => abrirComentario(b)}
                            >
                              Agregar
                            </Button>
                          )}
                        </td>
                      </tr>
                      {expandida === b.id && (
                        <tr className="no-imprimir region-detalle-fila">
                          <td colSpan={8} className="p-0">
                            <DetalleOrdenes
                              ordenes={detalleActual?.datos ? (detalleActual.datos.get(b.id) || []) : null}
                              cargando={!detalleActual}
                              error={detalleActual?.error}
                              reintentar={() => { setDetalle(null); setIntentoDetalle((n) => n + 1); }}
                            />
                          </td>
                        </tr>
                      )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </Table>
            </Card>
          ))}
        </>
      )}

      <Modal
        show={confirmarBorrado !== null}
        onHide={() => !borrando && setConfirmarBorrado(null)}
        backdrop={borrando ? "static" : true}
        keyboard={!borrando}
        centered
      >
        <Modal.Header closeButton={!borrando}>
          <Modal.Title className="h5">Borrar comentarios</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          Se eliminarán {confirmarBorrado?.ids.length} comentarios de las brigadas
          de la región {confirmarBorrado?.codigo} incluidas en la carga seleccionada,
          aunque estén ocultas por la búsqueda. Los comentarios se comparten entre
          cargas, por lo que también desaparecerán de otros informes de esas brigadas.
          Esta acción no se puede deshacer.
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" disabled={borrando} onClick={() => setConfirmarBorrado(null)}>
            Cancelar
          </Button>
          <Button variant="danger" disabled={borrando} onClick={borrar}>
            {borrando ? "Borrando..." : "Sí, borrar comentarios"}
          </Button>
        </Modal.Footer>
      </Modal>

      <Modal show={edit !== null} onHide={() => setEdit(null)} centered>
        {edit && (
          <Form onSubmit={guardar}>
            <Modal.Header closeButton>
              <Modal.Title className="h5">Comentario: {edit.unidad}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
              <Form.Group className="mb-3">
                <Form.Label>Observación</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={4}
                  autoFocus
                  value={edit.texto}
                  onChange={(e) => setEdit({ ...edit, texto: e.target.value })}
                />
                <Form.Text muted>Déjalo vacío y guarda para borrar el comentario.</Form.Text>
              </Form.Group>
              <Form.Group>
                <Form.Label>Tu nombre</Form.Label>
                <Form.Control
                  value={edit.autor}
                  onChange={(e) => setEdit({ ...edit, autor: e.target.value })}
                />
              </Form.Group>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="light" onClick={() => setEdit(null)}>Cancelar</Button>
              <Button type="submit" disabled={guardando}>
                {guardando ? "Guardando..." : "Guardar"}
              </Button>
            </Modal.Footer>
          </Form>
        )}
      </Modal>
    </>
  );
}