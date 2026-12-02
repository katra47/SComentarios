import { useEffect, useState } from "react";
import { Row, Col, Card, Spinner } from "react-bootstrap";
import CargaTxt from "../firebase/CargaTxt";
import { suscribirCargas, suscribirResumen } from "../services/cargasService";

export default function Inicio() {
  const [cargas, setCargas] = useState(null);
  const [resumen, setResumen] = useState(null);

  useEffect(() => suscribirCargas(setCargas, console.error), []);

  const ultima = cargas?.[0];

  useEffect(() => {
    if (!ultima) { setResumen(null); return; }
    return suscribirResumen(ultima.id, setResumen, console.error);
  }, [ultima?.id]);

  const t = resumen?.totales;
  const indicadores = [
    { titulo: "Resueltas", valor: t?.resueltas ?? 0, color: "success" },
    { titulo: "Pendientes", valor: t?.pendientes ?? 0, color: "warning" },
    { titulo: "Anuladas", valor: t?.anuladas ?? 0, color: "danger" },
    { titulo: "Cumplimiento", valor: `${t?.cumplimiento ?? 0}%`, color: "primary" },
  ];

  return (
    <>
      <CargaTxt />

      <h1 className="h3 fw-bold mb-1">Resumen general</h1>
      <p className="text-muted">
        {cargas === null ? <Spinner size="sm" /> : ultima
          ? `Última carga: ${ultima.nombreArchivo} (${new Date(ultima.fecha).toLocaleString()})`
          : "Aún no hay cargas. Sube un TXT para ver los indicadores."}
      </p>

      <Row className="g-3">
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
    </>
  );
}