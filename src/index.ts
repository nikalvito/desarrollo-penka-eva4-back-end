import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { pool } from './db/pool';
import authRoutes from './routes/auth';
import catalogoRoutes from './routes/catalogo';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', db: 'connected' });
  } catch {
    res.status(503).json({ status: 'error', db: 'disconnected' });
  }
});

app.get('/api/version', (_req, res) => {
  try {
    const versionPath = path.join(__dirname, '..', 'version.txt');
    const version = fs.existsSync(versionPath) ? fs.readFileSync(versionPath, 'utf8').trim() : 'dev';
    res.json({ version, host: process.env.INSTANCE_NAME || 'ec2-app' });
  } catch {
    res.json({ version: 'unknown' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api', catalogoRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: 'Recurso no encontrado.' });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(JSON.stringify({ timestamp: new Date().toISOString(), evento: 'UNHANDLED_ERROR', mensaje: err.message }));
  res.status(500).json({ error: 'Error interno del servidor.' });
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`PNKSecurity API escuchando en 127.0.0.1:${PORT}`);
});