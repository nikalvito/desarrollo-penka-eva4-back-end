import { Router, Request, Response } from 'express';
import { pool } from '../db/pool';
import { AuthRequest, requireAdmin, requireAuth } from '../middleware/auth';
import { validarPlato } from '../utils/validators';

const router = Router();

router.get('/catalogo', async (_req: Request, res: Response) => {
  try {
    const [restaurantes, cartas, categorias, platos] = await Promise.all([
      pool.query('SELECT * FROM restaurantes ORDER BY id'),
      pool.query('SELECT id, nombre, orden, restaurantes_id AS restautantes_id FROM cartas ORDER BY orden'),
      pool.query('SELECT * FROM categorias ORDER BY orden'),
      pool.query('SELECT * FROM platos ORDER BY id DESC'),
    ]);
    res.json({
      restaurantes: restaurantes.rows,
      cartas: cartas.rows,
      categorias: categorias.rows,
      platos: platos.rows,
    });
  } catch {
    res.status(500).json({ error: 'Error al consultar el catálogo.' });
  }
});

router.get('/platos', async (_req: Request, res: Response) => {
  try {
    const { rows } = await pool.query('SELECT * FROM platos ORDER BY id DESC');
    res.json(rows);
  } catch {
    res.status(500).json({ error: 'Error al obtener platos.' });
  }
});

router.post('/platos', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  let datos;
  try {
    datos = validarPlato(req.body ?? {});
  } catch (err: unknown) {
    res.status(400).json({ error: (err as Error).message });
    return;
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO platos (nombre, descripcion, tiempo, observaciones, precio, destacado, puntuacion, foto, categorias_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, '', $8)
       RETURNING *`,
      [datos.nombre, datos.descripcion, datos.tiempo, datos.observaciones, datos.precio, datos.destacado, datos.puntuacion, datos.categorias_id]
    );
    res.status(201).json(rows[0]);
  } catch {
    res.status(500).json({ error: 'Error al crear plato en base de datos.' });
  }
});

router.put('/platos/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = Number(String(req.params.id));
  if (!Number.isInteger(id) || id < 1) {
    res.status(400).json({ error: 'ID de plato inválido.' });
    return;
  }

  let datos;
  try {
    datos = validarPlato(req.body ?? {});
  } catch (err: unknown) {
    res.status(400).json({ error: (err as Error).message });
    return;
  }

  try {
    const { rows } = await pool.query(
      `UPDATE platos
       SET nombre = $1, descripcion = $2, tiempo = $3, observaciones = $4,
           precio = $5, destacado = $6, puntuacion = $7, categorias_id = $8
       WHERE id = $9
       RETURNING *`,
      [datos.nombre, datos.descripcion, datos.tiempo, datos.observaciones, datos.precio, datos.destacado, datos.puntuacion, datos.categorias_id, id]
    );
    if (rows.length === 0) {
      res.status(404).json({ error: 'Plato no encontrado.' });
      return;
    }
    res.json(rows[0]);
  } catch {
    res.status(500).json({ error: 'Error al actualizar plato.' });
  }
});

router.delete('/platos/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = Number(String(req.params.id));
  if (!Number.isInteger(id) || id < 1) {
    res.status(400).json({ error: 'ID de plato inválido.' });
    return;
  }

  try {
    const { rowCount } = await pool.query('DELETE FROM platos WHERE id = $1', [id]);
    if (!rowCount) {
      res.status(404).json({ error: 'Plato no encontrado.' });
      return;
    }
    res.status(204).send();
  } catch {
    res.status(500).json({ error: 'Error al eliminar plato.' });
  }
});

router.get('/comentarios/:restauranteId', async (req: Request, res: Response) => {
  const restauranteId = Number(String(req.params.restauranteId));
  if (!Number.isInteger(restauranteId) || restauranteId < 1) {
    res.status(400).json({ error: 'ID de restaurante inválido.' });
    return;
  }
  try {
    const { rows } = await pool.query(
      `SELECT id, usuario, comentario, id_restaurante, usuario_id, TO_CHAR(fecha, 'YYYY-MM-DD') AS fecha
       FROM comentarios WHERE id_restaurante = $1 ORDER BY id DESC`,
      [restauranteId]
    );
    res.json(rows);
  } catch {
    res.status(500).json({ error: 'Error al consultar comentarios.' });
  }
});

router.post('/comentarios', requireAuth, async (req: AuthRequest, res: Response) => {
  const usuario = typeof req.body?.usuario === 'string' ? req.body.usuario.trim() : '';
  const comentario = typeof req.body?.comentario === 'string' ? req.body.comentario.trim() : '';
  const idRestaurante = Number(req.body?.id_restaurante);

  if (usuario.length < 2 || usuario.length > 60) {
    res.status(400).json({ error: 'El nombre debe tener entre 2 y 60 caracteres.' });
    return;
  }
  if (comentario.length < 5 || comentario.length > 300) {
    res.status(400).json({ error: 'El comentario debe tener entre 5 y 300 caracteres.' });
    return;
  }
  if (!Number.isInteger(idRestaurante) || idRestaurante < 1) {
    res.status(400).json({ error: 'Restaurante inválido.' });
    return;
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO comentarios (usuario, comentario, id_restaurante, usuario_id)
       VALUES ($1, $2, $3, $4)
       RETURNING id, usuario, comentario, id_restaurante, usuario_id, TO_CHAR(fecha, 'YYYY-MM-DD') AS fecha`,
      [usuario, comentario, idRestaurante, req.user?.id ?? null]
    );
    res.status(201).json(rows[0]);
  } catch {
    res.status(500).json({ error: 'Error al guardar comentario.' });
  }
});

router.delete('/comentarios/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const id = Number(String(req.params.id));
  if (!Number.isInteger(id) || id < 1) {
    res.status(400).json({ error: 'ID de comentario inválido.' });
    return;
  }

  try {
    const { rows } = await pool.query('SELECT id, usuario_id FROM comentarios WHERE id = $1', [id]);
    if (rows.length === 0) {
      res.status(404).json({ error: 'Comentario no encontrado.' });
      return;
    }
    const comentario = rows[0];
    if (req.user?.rol !== 'admin' && comentario.usuario_id !== req.user?.id) {
      res.status(403).json({ error: 'No tiene permisos para eliminar el comentario de otro usuario.' });
      return;
    }

    await pool.query('DELETE FROM comentarios WHERE id = $1', [id]);
    res.status(204).send();
  } catch {
    res.status(500).json({ error: 'Error al eliminar comentario.' });
  }
});

export default router;