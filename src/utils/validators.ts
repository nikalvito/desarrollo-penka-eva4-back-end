export function validarEmail(email: unknown): boolean {
  if (typeof email !== 'string') return false;
  const limpio = email.trim();
  return limpio.length > 0 && limpio.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpio);
}

export function validarPassword(password: unknown): boolean {
  return typeof password === 'string' && password.length >= 8 && password.length <= 64;
}

export interface PlatoInput {
  nombre: string;
  precio: number;
  tiempo: string;
  puntuacion: number;
  destacado: boolean;
  categorias_id: number;
  descripcion: string;
  observaciones: string;
}

export function validarPlato(body: Record<string, unknown>): PlatoInput {
  const nombre = typeof body.nombre === 'string' ? body.nombre.trim() : '';
  const descripcion = typeof body.descripcion === 'string' ? body.descripcion.trim() : '';
  const observaciones = typeof body.observaciones === 'string' ? body.observaciones.trim() : '';
  const tiempo = typeof body.tiempo === 'string' ? body.tiempo.trim() : '';
  const precio = Number(body.precio);
  const puntuacion = body.puntuacion === undefined ? 5 : Number(body.puntuacion);
  const categorias_id = Number(body.categorias_id);
  const destacado = Boolean(body.destacado);

  if (nombre.length < 3 || nombre.length > 100) {
    throw new Error('El nombre del plato debe tener entre 3 y 100 caracteres.');
  }
  if (!Number.isFinite(precio) || precio <= 0) {
    throw new Error('El precio debe ser un número mayor a 0.');
  }
  if (!Number.isInteger(puntuacion) || puntuacion < 0 || puntuacion > 5) {
    throw new Error('La puntuación debe estar entre 0 y 5.');
  }
  if (!Number.isInteger(categorias_id) || categorias_id < 1) {
    throw new Error('Debe seleccionar una categoría válida.');
  }
  if (descripcion.length > 300 || observaciones.length > 300) {
    throw new Error('La descripción y observaciones no pueden superar los 300 caracteres.');
  }

  return {
    nombre,
    precio: Math.round(precio),
    tiempo,
    puntuacion,
    destacado,
    categorias_id,
    descripcion,
    observaciones,
  };
}
