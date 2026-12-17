'use strict';

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const { verificarConexionDb } = require('./db/connection');
const authRoutes = require('./routes/authRoutes');
const calificacionRoutes = require('./routes/calificacionRoutes');
const portalFamiliarRoutes = require('./routes/portalFamiliarRoutes');
const regenciaRoutes = require('./routes/regenciaRoutes');
const comunicadoRoutes = require('./routes/comunicadoRoutes');
const gestionRoutes = require('./routes/gestionRoutes');
const { manejarErrores } = require('./middleware/errorMiddleware');
const { INFRAESTRUCTURA_CONFIG } = require('./utils/constantes');

function crearApp() {
  const app = express();

  app.set('trust proxy', INFRAESTRUCTURA_CONFIG.SALTOS_PROXY_CONFIABLES);
  app.use(helmet());
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
      credentials: true
    })
  );
  app.use(express.json({ limit: '512kb' }));
  app.use(cookieParser());

  app.get('/health', (_req, res) => {
    try {
      const dbConectada = verificarConexionDb();
      if (!dbConectada) {
        return res.status(503).json({ status: 'error', database: 'disconnected' });
      }
      return res.status(200).json({
        status: 'ok',
        database: 'connected',
        timestamp: new Date().toISOString()
      });
    } catch (_err) {
      return res.status(503).json({ status: 'error', database: 'disconnected' });
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/academico', calificacionRoutes);
  app.use('/api/portal', portalFamiliarRoutes);
  app.use('/api/regencia', regenciaRoutes);
  app.use('/api/comunicados', comunicadoRoutes);
  app.use('/api/gestion', gestionRoutes);

  app.use((_req, res) => {
    res.status(404).json({
      error: 'Recurso no encontrado.',
      codigo: 'NO_ENCONTRADO',
      detalles: []
    });
  });

  app.use(manejarErrores);
  return app;
}

module.exports = { crearApp };
