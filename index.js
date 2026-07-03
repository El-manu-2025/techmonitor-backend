const express = require("express");
const cors = require("cors");
require("dotenv").config();

const pool = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    app: "TechMonitor",
    message: "API funcionando correctamente",
  });
});

app.get("/api/status", async (req, res) => {
  const inicio = Date.now();

  try {
    await pool.query("SELECT NOW()");
    const tiempoRespuesta = Date.now() - inicio;

    res.json({
      status: "ok",
      app: "TechMonitor",
      backend: process.env.BACKEND_NAME || "backend-local",
      provider: process.env.PROVIDER_NAME || "Local",
      database: "connected",
      responseTimeMs: tiempoRespuesta,
      timestamp: new Date(),
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      app: "TechMonitor",
      database: "disconnected",
      error: error.message,
    });
  }
});

app.get("/api/eventos", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM eventos ORDER BY fecha DESC"
    );

    res.json({
      backend: process.env.BACKEND_NAME || "backend-local",
      provider: process.env.PROVIDER_NAME || "Local",
      total: result.rows.length,
      eventos: result.rows,
    });
  } catch (error) {
    res.status(500).json({
      error: "Error al obtener eventos",
      detalle: error.message,
    });
  }
});

app.post("/api/eventos", async (req, res) => {
  try {
    const {
      servidor,
      tipo_evento,
      descripcion,
      nivel,
      origen,
      tiempo_respuesta_ms,
    } = req.body;

    if (!servidor || !tipo_evento || !descripcion || !nivel || !origen) {
      return res.status(400).json({
        error: "Todos los campos son obligatorios",
      });
    }

    const result = await pool.query(
      `INSERT INTO eventos 
      (servidor, tipo_evento, descripcion, nivel, origen, tiempo_respuesta_ms)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *`,
      [
        servidor,
        tipo_evento,
        descripcion,
        nivel,
        origen,
        tiempo_respuesta_ms || null,
      ]
    );

    res.status(201).json({
      message: "Evento registrado correctamente",
      backend: process.env.BACKEND_NAME || "backend-local",
      provider: process.env.PROVIDER_NAME || "Local",
      evento: result.rows[0],
    });
  } catch (error) {
    res.status(500).json({
      error: "Error al registrar evento",
      detalle: error.message,
    });
  }
});

app.post("/api/health-check", async (req, res) => {
  const inicio = Date.now();

  try {
    await pool.query("SELECT NOW()");
    const tiempoRespuesta = Date.now() - inicio;

    let tipoEvento = "Backend activo";
    let nivel = "Bajo";
    let descripcion =
      "El backend respondió correctamente y la base de datos está conectada.";

    if (tiempoRespuesta > 700) {
      tipoEvento = "Latencia alta";
      nivel = "Medio";
      descripcion =
        "El backend respondió, pero el tiempo de respuesta fue elevado.";
    }

    const result = await pool.query(
      `INSERT INTO eventos
      (servidor, tipo_evento, descripcion, nivel, origen, tiempo_respuesta_ms)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *`,
      [
        process.env.BACKEND_NAME || "backend-local",
        tipoEvento,
        descripcion,
        nivel,
        "Automático",
        tiempoRespuesta,
      ]
    );

    res.json({
      message: "Health check ejecutado correctamente",
      backend: process.env.BACKEND_NAME || "backend-local",
      provider: process.env.PROVIDER_NAME || "Local",
      evento_generado: result.rows[0],
    });
  } catch (error) {
    res.status(500).json({
      message: "Error en health check",
      backend: process.env.BACKEND_NAME || "backend-local",
      error: error.message,
    });
  }
});

app.listen(PORT, () => {
  console.log(`TechMonitor API funcionando en http://localhost:${PORT}`);
});