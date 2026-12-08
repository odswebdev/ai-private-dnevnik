import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";
import "./brand-overrides.css";
import "./production-polish.css";
import "./dashboard-refinement.css";
import "./a11y-polish.css";
import "./visual-polish.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
