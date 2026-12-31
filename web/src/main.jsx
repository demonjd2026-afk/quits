import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { Agents, End, Top } from "./app.jsx";

createRoot(document.getElementById("top-root")).render(<StrictMode><Top /></StrictMode>);
createRoot(document.getElementById("agents-root")).render(<StrictMode><Agents /></StrictMode>);
createRoot(document.getElementById("end-root")).render(<StrictMode><End /></StrictMode>);

// The assistant mounts after the page, and the page works without it.
import("@site/site.js").catch((error) => console.error("Assistant did not load", error));
