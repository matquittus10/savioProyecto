'use strict';

require('dotenv').config();
const { inicializarBaseDeDatos } = require('./db/connection');
const { poblarBaseDeDatos } = require('./db/seed');
const { crearApp } = require('./app');

const PUERTO = Number(process.env.PORT) || 3000;

inicializarBaseDeDatos();
poblarBaseDeDatos();

const app = crearApp();

app.listen({ port: PUERTO, host: process.env.BACKEND_HOST }, () => {
  console.log(`API Plataforma Educativa IDS activa en http://localhost:${PUERTO}`);
});
