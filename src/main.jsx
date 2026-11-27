import { render } from "preact";
import "@fontsource/fredoka/latin-600.css";
import "@fontsource/open-sans/latin-400.css";
import "@fontsource/open-sans/latin-600.css";
import "@fontsource/open-sans/latin-700.css";
import App from "./App.jsx";
import "./style.css";

render(<App />, document.getElementById("app"));
