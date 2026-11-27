import { Link } from "preact-router/match";
import { instagramUrl, stravaLabel, stravaUrl } from "./config.js";
import InstagramIcon from "./InstagramIcon.jsx";
import StravaIcon from "./StravaIcon.jsx";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <p>© {new Date().getFullYear()} Slow Running Club Karlsruhe</p>
        <nav className="footer-links" aria-label="Rechtliches und Social Media">
          <Link href="/impressum">Impressum</Link>
          <Link href="/datenschutz">Datenschutz</Link>
          <a
            href={instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Instagram"
          >
            <InstagramIcon />
          </a>
          <a
            href={stravaUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={stravaLabel}
          >
            <StravaIcon />
          </a>
        </nav>
      </div>
    </footer>
  );
}
