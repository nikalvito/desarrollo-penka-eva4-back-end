import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthPayload {
  id: number;
  nombre: string;
  email: string;
  rol: 'admin' | 'cliente';
}

export interface AuthRequest extends Request {
  user?: AuthPayload;
  token?: string;
}

const tokensRevocados = new Set<string>();

const getSecret = (): string => process.env.JWT_SECRET || 'dev-secret-cambiar-en-produccion';

export function signToken(payload: AuthPayload): string {
  return jwt.sign(payload, getSecret(), { expiresIn: '4h' });
}

export function revocarToken(token: string): void {
  tokensRevocados.add(token);
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Token de autenticación requerido.' });
    return;
  }
  const token = header.slice(7);
  if (tokensRevocados.has(token)) {
    res.status(401).json({ error: 'La sesión fue cerrada. Inicie sesión nuevamente.' });
    return;
  }
  try {
    req.user = jwt.verify(token, getSecret()) as AuthPayload;
    req.token = token;
    next();
  } catch {
    res.status(401).json({ error: 'Token inválido o expirado.' });
  }
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.rol !== 'admin') {
    res.status(403).json({ error: 'Acceso denegado: se requieren permisos de administrador.' });
    return;
  }
  next();
}