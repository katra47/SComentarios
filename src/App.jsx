import { Routes, Route, Navigate } from "react-router-dom";
import { Container } from "react-bootstrap";
import Header from "./components/Header";
import Inicio from "./pages/Inicio";
import Brigadas from "./pages/Brigadas";
import Historial from "./pages/Historial";
import Region from "./pages/Region";

export default function App() {
  return (
    <>
      <Header />
      <Container as="main" className="py-4">
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/brigadas" element={<Brigadas />} />
          <Route path="/region/:codigo" element={<Region />} />
          <Route path="/historial" element={<Historial />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Container>
    </>
  );
}