import { useState } from "react";
import { NavLink } from "react-router-dom";
import { Navbar, Nav, Container } from "react-bootstrap";
import "./Header.css";

const enlaces = [
  { to: "/", label: "Inicio" },
  { to: "/brigadas", label: "Brigadas" },
  { to: "/region/COR", label: "COR", punto: "cor" },
  { to: "/region/NORI", label: "NORI", punto: "nori" },
  { to: "/region/PET", label: "PET", punto: "pet" },
  { to: "/historial", label: "Historial" },
];

export default function Header() {
  const [expandido, setExpandido] = useState(false);
  const cerrar = () => setExpandido(false);

  return (
    <Navbar
      expand="lg"
      sticky="top"
      expanded={expandido}
      onToggle={setExpandido}
      className="app-header shadow-sm"
      data-bs-theme="dark"
    >
      <Container fluid className="px-3 px-lg-4">
        <Navbar.Brand
          as={NavLink}
          to="/"
          onClick={cerrar}
          className="app-header__brand"
        >
          <span className="app-header__marca">CC</span>
          <span className="app-header__titulo">
            Control de Cargas
            <small>STCOM</small>
          </span>
        </Navbar.Brand>

        <Navbar.Toggle aria-controls="menu-principal" className="app-header__toggle" />

        <Navbar.Collapse id="menu-principal">
          <Nav className="ms-auto app-header__nav gap-lg-1">
            {enlaces.map(({ to, label, punto }) => (
              <Nav.Link
                key={to}
                as={NavLink}
                to={to}
                end={to === "/"}
                onClick={cerrar}
                className="app-header__link"
              >
                {punto && <span className={`app-header__punto punto--${punto}`} />}
                {label}
              </Nav.Link>
            ))}
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
}