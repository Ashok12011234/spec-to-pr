import express from "express";
import { renderInvoiceHtml } from "./render.js";

export const app = express();

app.get("/healthz", (_req, res) => {
  res.status(200).json({ ok: true });
});

app.get("/", (_req, res) => {
  res.status(200).type("html").send(renderInvoiceHtml());
});

const PORT = Number(process.env.PORT ?? 3000);

// Bind to 127.0.0.1: the QA sandbox runs with networking disabled, so the
// server and the browser only ever talk over loopback.
app.listen(PORT, "127.0.0.1", () => {
  console.log(`invoice app listening on http://127.0.0.1:${PORT}`);
});
