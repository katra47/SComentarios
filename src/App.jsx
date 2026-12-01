import { Routes, Route, Navigate } from "react-router-dom";
import { Container } from "react-bootstrap";
import Header from "./components/Header";
import Inicio from "./pages/Inicio";
import Brigadas from "./pages/Brigadas";
import Historial from "./pages/Historial";
import Region from "./pages/Region";

export default function App() {
  return (
    <div className="min-vh-100 bg-body-tertiary">
      <Header />
      <Container as="main" fluid="xl" className="py-4 py-lg-5">
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/brigadas" element={<Brigadas />} />
          <Route path="/region/:codigo" element={<Region />} />
          <Route path="/historial" element={<Historial />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Container>
    </div>
  );
}