import { Routes, Route, Navigate } from "react-router-dom";
import { Container } from "react-bootstrap";
import Header from "./components/Header";
import Inicio from "./pages/Inicio";
import Brigadas from "./pages/Brigadas";
import Historial from "./pages/Historial";
import Region from "./pages/Region";
import Reconexiones from "./pages/Reconexiones";

export default function App() {
  return (
    <div className="min-vh-100 bg-body-tertiary">
      <Header />
      <Container as="main" fluid className="px-3 px-lg-4 py-4">
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/brigadas" element={<Brigadas />} />
          <Route path="/region/:codigo" element={<Region />} />
          <Route path="/region/:codigo/reconexiones" element={<Reconexiones />} />
          <Route path="/historial" element={<Historial />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Container>
    </div>
  );
}