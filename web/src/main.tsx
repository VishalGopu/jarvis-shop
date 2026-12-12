import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import "@fontsource-variable/figtree";
import "./theme.css";
import { DialogHost } from "./components/Sheet";
import { setServer } from "./lib/api";
import { Onboarding } from "./pages/Onboarding";
import { Counter } from "./pages/Counter";
import { Kitchen } from "./pages/Kitchen";
import { Owner } from "./pages/Owner";
import { Admin } from "./pages/Admin";
import { SelfOrder } from "./pages/SelfOrder";

setServer(false);
// installable web app (browsers only allow this over HTTPS or on localhost)
if ("serviceWorker" in navigator && import.meta.env.PROD) navigator.serviceWorker.register("/sw.js").catch(() => {});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <DialogHost>
        <Routes>
          <Route path="/" element={<Onboarding />} />
          <Route path="/counter" element={<Counter />} />
          <Route path="/kitchen" element={<Kitchen />} />
          <Route path="/owner" element={<Owner />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/order/:code" element={<SelfOrder />} />
          <Route path="*" element={<Onboarding />} />
        </Routes>
      </DialogHost>
    </BrowserRouter>
  </StrictMode>,
);
