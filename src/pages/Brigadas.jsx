import { useEffect, useMemo, useRef, useState } from "react";
import {
  Table, Button, Modal, Form, Alert, Spinner, Badge, Row, Col,
} from "react-bootstrap";
import {
  suscribirBrigadas, guardarBrigada, eliminarBrigada, importarBrigadas,
} from "../services/brigadasService";
import { leerExcelBrigadas, REGIONES, generarUtNombre, descargarExcelBrigadas } from "../utils/importExcel";

const VACIA = {
  unidadOperativa: "", ut: "", responsable: "",
  region: "COR", utNombre: "", supervisor: "",
};
const COLOR_REGION = { COR: "primary", NORI: "success", PET: "secondary" };

export default function Brigadas() {
  const [brigadas, setBrigadas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [importando, setImportando] = useState(false);
  const [mensaje, setMensaje] = useState(null); // {tipo, texto}
  const [busqueda, setBusqueda] = useState("");
  const [filtroRegion, setFiltroRegion] = useState("");
  const [form, setForm] = useState(null); // null = modal cerrado
  const [editando, setEditando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const inputExcel = useRef(null);

  // Suscripción en tiempo real a Firestore
  useEffect(() => {
    setCargando(true);
    const cancelar = suscribirBrigadas(
      (lista) => {
        setBrigadas(lista);
        setCargando(false);
      },
      (err) => {
        setMensaje({ tipo: "danger", texto: `Error en tiempo real: ${err.message}` });
        setCargando(false);
      }
    );
    return cancelar; // se desuscribe al salir de la página
  }, []);

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return brigadas.filter((b) => {
      if (filtroRegion && b.region !== filtroRegion) return false;
      if (!q) return true;
      return [b.unidadOperativa, b.ut, b.utNombre, b.responsable, b.supervisor]
        .some((v) => String(v || "").toLowerCase().includes(q));
    });
  }, [brigadas, busqueda, filtroRegion]);

  const abrirNueva = () => { setForm({ ...VACIA }); setEditando(false); };
  const abrirEditar = (b) => { setForm({ ...VACIA, ...b }); setEditando(true); };
  const cambiar = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  const descargar = () => {
    try {
      descargarExcelBrigadas(visibles, filtroRegion);
    } catch (err) {
      setMensaje({ tipo: "danger", texto: `No se pudo descargar: ${err.message}` });
    }
  };

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    try {
      await guardarBrigada(form);
      setForm(null);
      setMensaje({ tipo: "success", texto: "Brigada guardada." });
    } catch (err) {
      setMensaje({ tipo: "danger", texto: `No se pudo guardar: ${err.message}` });
    }
    setGuardando(false);
  };

  const borrar = async (b) => {
    if (!window.confirm(`¿Eliminar la brigada ${b.unidadOperativa}?`)) return;
    try {
      await eliminarBrigada(b.id);
      setMensaje({ tipo: "success", texto: "Brigada eliminada." });
    } catch (err) {
      setMensaje({ tipo: "danger", texto: `No se pudo eliminar: ${err.message}` });
    }
  };

  const importar = async (e) => {
    const archivo = e.target.files[0];
    e.target.value = ""; // permite elegir el mismo archivo otra vez
    if (!archivo) return;
    setImportando(true);
    try {
      const { brigadas: lista, errores } = await leerExcelBrigadas(archivo);
      if (lista.length === 0) {
        setMensaje({ tipo: "danger", texto: errores.join(" ") });
      } else {
        await importarBrigadas(lista);
        setMensaje({
          tipo: errores.length ? "warning" : "success",
          texto:
            `${lista.length} brigadas importadas.` +
            (errores.length
              ? ` ${errores.length} filas omitidas: ${errores.slice(0, 5).join(" | ")}` +
                (errores.length > 5 ? " ..." : "")
              : ""),
        });
      }
    } catch (err) {
      setMensaje({ tipo: "danger", texto: `Error al importar: ${err.message}` });
    }
    setImportando(false);
  };

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h1 className="h3 fw-bold m-0">
          Administración de brigadas{" "}
          <Badge bg="dark" pill>{brigadas.length}</Badge>
        </h1>
        <div className="d-flex flex-wrap gap-2">
          <input
            ref={inputExcel}
            type="file"
            accept=".xlsx,.xls"
            hidden
            onChange={importar}
          />
          <Button
            variant="outline-secondary"
            disabled={importando}
            onClick={() => inputExcel.current.click()}
          >
            {importando ? "Importando..." : "Importar Excel"}
          </Button>
          <Button variant="outline-success" disabled={cargando || importando || !visibles.length} onClick={descargar} title="Descargar las brigadas del filtro actual">
            Descargar Excel
          </Button>
          <Button variant="primary" onClick={abrirNueva}>Nueva brigada</Button>
        </div>
      </div>

      {mensaje && (
        <Alert variant={mensaje.tipo} dismissible onClose={() => setMensaje(null)}>
          {mensaje.texto}
        </Alert>
      )}

      <Row className="g-2 mb-3">
        <Col md={8}>
          <Form.Control
            placeholder="Buscar por unidad, UT, responsable o supervisor..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </Col>
        <Col md={4}>
          <Form.Select value={filtroRegion} onChange={(e) => setFiltroRegion(e.target.value)}>
            <option value="">Todas las regiones</option>
            {REGIONES.map((r) => <option key={r} value={r}>{r}</option>)}
          </Form.Select>
        </Col>
      </Row>

      <Table striped hover responsive className="bg-white shadow-sm align-middle small mb-0">
        <thead className="table-primary">
          <tr>
            <th>Unidad operativa</th>
            <th>UT</th>
            <th>UT-Nombre</th>
            <th>Responsable</th>
            <th>Supervisor</th>
            <th>Región</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {cargando ? (
            <tr>
              <td colSpan={7} className="text-center py-4">
                <Spinner size="sm" /> Cargando...
              </td>
            </tr>
          ) : visibles.length === 0 ? (
            <tr>
              <td colSpan={7} className="text-center text-muted py-4">
                {brigadas.length === 0
                  ? "Aún no hay brigadas. Importa tu Excel o crea una nueva."
                  : "Sin resultados para el filtro."}
              </td>
            </tr>
          ) : (
            visibles.map((b) => (
              <tr key={b.id}>
                <td className="fw-semibold">{b.unidadOperativa}</td>
                <td>{b.ut}</td>
                <td>{b.utNombre}</td>
                <td>{b.responsable}</td>
                <td>{b.supervisor}</td>
                <td><Badge bg={COLOR_REGION[b.region]}>{b.region}</Badge></td>
                <td className="text-end text-nowrap">
                  <Button size="sm" variant="outline-primary" className="me-1" onClick={() => abrirEditar(b)}>
                    Editar
                  </Button>
                  <Button size="sm" variant="outline-danger" onClick={() => borrar(b)}>
                    Eliminar
                  </Button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </Table>

      {/* Modal crear / editar */}
      <Modal show={form !== null} onHide={() => setForm(null)} centered>
        {form && (
          <Form onSubmit={guardar}>
            <Modal.Header closeButton>
              <Modal.Title>{editando ? "Editar brigada" : "Nueva brigada"}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
              <Form.Group className="mb-3">
                <Form.Label>Unidad operativa *</Form.Label>
                <Form.Control
                  name="unidadOperativa"
                  value={form.unidadOperativa}
                  onChange={cambiar}
                  disabled={editando}
                  required
                />
                {editando && (
                  <Form.Text muted>La clave no se puede cambiar.</Form.Text>
                )}
              </Form.Group>
              <Row>
                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>UT</Form.Label>
                    <Form.Control name="ut" value={form.ut} onChange={cambiar} />
                  </Form.Group>
                </Col>
                <Col md={8}>
                  <Form.Group className="mb-3">
                    <Form.Label>UT-Nombre</Form.Label>
                    <Form.Control value={generarUtNombre(form.ut, form.responsable)} readOnly className="bg-light" />
                    <Form.Text muted>Se genera automáticamente.</Form.Text>
                  </Form.Group>
                </Col>
              </Row>
              <Form.Group className="mb-3">
                <Form.Label>Responsable</Form.Label>
                <Form.Control name="responsable" value={form.responsable} onChange={cambiar} />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Supervisor</Form.Label>
                <Form.Control name="supervisor" value={form.supervisor} onChange={cambiar} />
              </Form.Group>
              <Form.Group>
                <Form.Label>Región *</Form.Label>
                <Form.Select name="region" value={form.region} onChange={cambiar}>
                  {REGIONES.map((r) => <option key={r} value={r}>{r}</option>)}
                </Form.Select>
              </Form.Group>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="light" onClick={() => setForm(null)}>Cancelar</Button>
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