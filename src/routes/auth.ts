import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../db/pool';
import { AuthRequest, requireAuth, revocarToken, signToken } from '../middleware/auth';
import { validarEmail, validarPassword } from '../utils/validators';

const router = Router();

function enmascararEmail(email: string): string {
  const [user, domain] = email.trim().toLowerCase().split('@');
  if (!user || !domain) return '***';
  return `${user.slice(0, 2)}***@${domain}`;
}

function registrarEventoAuth(evento: string, resultado: 'SUCCESS' | 'FAILURE', email: string, req: Request, detalle?: string): void {
  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      evento,
      resultado,
      usuario: enmascararEmail(email),
      ip: req.ip || req.socket.remoteAddress || 'unknown',
      ...(detalle ? { detalle } : {}),
    })
  );
}

router.post('/login', async (req: Request, res: Response) => {
  const { email, password } = req.body ?? {};
  if (!validarEmail(email) || typeof password !== 'string' || !password) {
    registrarEventoAuth('AUTH_LOGIN', 'FAILURE', String(email ?? ''), req, 'FORMATO_INVALIDO');
    res.status(400).json({ error: 'Ingrese un correo electrónico y contraseña válidos.' });
    return;
  }

  try {
    const { rows } = await pool.query(
      'SELECT id, nombre, email, password_hash, rol FROM usuarios WHERE LOWER(email) = LOWER($1)',
      [email.trim()]
    );
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      registrarEventoAuth('AUTH_LOGIN', 'FAILURE', email, req, 'CREDENCIALES_INVALIDAS');
      res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
      return;
    }

    const sesion = { id: user.id, nombre: user.nombre, email: user.email, rol: user.rol };
    const token = signToken(sesion);
    registrarEventoAuth('AUTH_LOGIN', 'SUCCESS', user.email, req);
    res.json({ token, user: sesion });
  } catch {
    res.status(500).json({ error: 'Error interno al iniciar sesión.' });
  }
});

router.post('/logout', requireAuth, (req: AuthRequest, res: Response) => {
  if (req.token) {
    revocarToken(req.token);
  }
  if (req.user?.email) {
    registrarEventoAuth('AUTH_LOGOUT', 'SUCCESS', req.user.email, req);
  }
  res.json({ message: 'Sesión cerrada correctamente.' });
});

router.post('/register', async (req: Request, res: Response) => {
  const { nombre, email, password } = req.body ?? {};
  const nombreLimpio = typeof nombre === 'string' ? nombre.trim() : '';

  if (nombreLimpio.length < 3 || nombreLimpio.length > 80) {
    res.status(400).json({ error: 'El nombre debe tener entre 3 y 80 caracteres.' });
    return;
  }
  if (!validarEmail(email)) {
    res.status(400).json({ error: 'Ingrese un correo electrónico válido.' });
    return;
  }
  if (!validarPassword(password)) {
    res.status(400).json({ error: 'La contraseña debe tener entre 8 y 64 caracteres.' });
    return;
  }

  try {
    const hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      `INSERT INTO usuarios (nombre, email, password_hash, rol)
       VALUES ($1, LOWER($2), $3, 'cliente')
       RETURNING id, nombre, email, rol`,
      [nombreLimpio, email.trim(), hash]
    );
    const sesion = rows[0];
    const token = signToken(sesion);
    registrarEventoAuth('AUTH_REGISTER', 'SUCCESS', sesion.email, req);
    res.status(201).json({ token, user: sesion });
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr.code === '23505') {
      res.status(409).json({ error: 'Ya existe una cuenta registrada con ese correo.' });
      return;
    }
    res.status(500).json({ error: 'Error interno al registrar usuario.' });
  }
});

export default router;