import { useEffect } from "preact/hooks";
import Router, { route } from "preact-router";
import Footer from "./Footer.jsx";
import Datenschutz from "./pages/Datenschutz.jsx";
import Home from "./pages/Home.jsx";
import Impressum from "./pages/Impressum.jsx";

// Alte Unterseiten sind jetzt Abschnitte der Startseite; Links von Instagram & Co. sollen weiter funktionieren.
function Redirect({ to }) {
  useEffect(() => {
    route(to, true);
  }, []);
  return null;
}

export default function App() {
  return (
    <>
      <Router>
        <Home path="/" />
        <Impressum path="/impressum" />
        <Datenschutz path="/datenschutz" />
        <Redirect path="/neu-hier" to="/#so-laeufts" />
        <Redirect path="/was-ist-slow-running" to="/#warum" />
        <Redirect path="/faq" to="/#faq" />
        <Redirect default to="/" />
      </Router>
      <Footer />
    </>
  );
}
