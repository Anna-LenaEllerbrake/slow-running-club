import { useEffect, useState } from "preact/hooks";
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

// Der Squad-Bereich bringt das Amplify-SDK mit und wird deshalb erst bei Bedarf geladen.
function SquadRoute() {
  const [Page, setPage] = useState(null);
  useEffect(() => {
    import("./pages/Squad.jsx").then((module) => setPage(() => module.default));
  }, []);
  return Page ? <Page /> : <main className="container squad-page"><p>Lädt …</p></main>;
}

export default function App() {
  return (
    <>
      <Router>
        <Home path="/" />
        <Impressum path="/impressum" />
        <Datenschutz path="/datenschutz" />
        <SquadRoute path="/squad" />
        <Redirect path="/neu-hier" to="/#so-laeufts" />
        <Redirect path="/was-ist-slow-running" to="/#warum" />
        <Redirect path="/faq" to="/#faq" />
        <Redirect default to="/" />
      </Router>
      <Footer />
    </>
  );
}
