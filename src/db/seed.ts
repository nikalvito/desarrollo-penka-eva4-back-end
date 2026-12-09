import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { pool } from './pool';

async function seed() {
  const schemaPath = path.resolve(__dirname, '../../sql/01_schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  await pool.query(schemaSql);

  await pool.query(`
    INSERT INTO restaurantes (id, nombre, fono, email, foto, calle, numero, comuna, region) VALUES
      (1, 'Afríca Restobar', '22334455', 'mail@correo.cl', 'resto1.jpg', 'Avenida Argentina', '951', 'La Serena', 'Coquimbo'),
      (2, 'Restaurant la Bahía', '512323232', 'mail1@correo.cl', 'resto2.png', 'Balmaceda', '357', 'La Serena', 'Coquimbo')
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO cartas (id, nombre, orden, restaurantes_id) VALUES
      (1, 'Vinos', 1, 1), (2, 'Bebidas', 2, 1), (3, 'Entradas', 3, 1), (4, 'Principales', 4, 1),
      (5, 'Postres', 5, 1), (7, 'Pizzas', 6, 1), (8, 'Dulces', 7, 1), (6, 'Helados', 9, 1),
      (10, 'Vinos', 1, 2), (11, 'Principal', 2, 2), (12, 'Comiditas', 3, 2)
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO categorias (id, nombre, cartas_id, orden) VALUES
      (1, 'Blancos', 1, 1), (2, 'Tintos', 1, 2), (10, 'Con Alcohol', 2, 1), (11, 'Sin Alcohol', 2, 2),
      (7, 'Frías', 3, 1), (8, 'Calientes', 3, 2), (3, 'Carnes', 4, 1), (4, 'Pescados', 4, 2),
      (5, 'Mariscos', 4, 3), (6, 'Pastas', 4, 4), (12, 'Blancos', 10, 1), (13, 'Tintos', 10, 2), (14, 'Carnes', 11, 1)
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO platos (id, nombre, descripcion, tiempo, observaciones, precio, destacado, puntuacion, foto, categorias_id) VALUES
      (1, 'Ensalada Cesar', 'Ensalada con queso', '15 minutos', '', 3500, FALSE, 4, 'item1.jpg', 7),
      (2, 'Crema de espinacas', 'Crema a base de espinacas y finas hierbas', '20 minutos', '', 2000, TRUE, 4, 'item2.jpg', 8),
      (4, 'Pisco Sour', 'Pisco sour casero', '15 minutos', '', 3500, FALSE, 4, 'item4.jpg', 10),
      (5, 'Lomo a lo Pobre', 'Lomo con papas fritas, huevo y cebolla', '30 minutos', 'Muy sabroso', 12500, TRUE, 5, 'item5.jpg', 3),
      (7, 'Lomo a lo Pobre Especial', 'Lomo a lo Pobre', '20 minutos', 'Rico Lomo a lo Pobre', 9900, TRUE, 3, 'item3.jpg', 3)
    ON CONFLICT (id) DO NOTHING;
  `);

  const hash = await bcrypt.hash('Inacap2026.', 10);
  await pool.query(
    `INSERT INTO usuarios (id, nombre, email, password_hash, rol) VALUES
      (1, 'Administrador', 'admin@gmail.com', $1, 'admin'),
      (2, 'Alondra', 'alondra@gmail.com', $1, 'cliente')
     ON CONFLICT (email) DO NOTHING`,
    [hash]
  );

  await pool.query(`
    INSERT INTO comentarios (id, usuario, comentario, id_restaurante, usuario_id, fecha) VALUES
      (1, 'Alondra', 'Muy rico el Lomo a lo Pobre y excelente atención.', 1, 2, '2026-11-28')
    ON CONFLICT (id) DO NOTHING;
  `);

  for (const tabla of ['restaurantes', 'cartas', 'categorias', 'platos', 'usuarios', 'comentarios']) {
    await pool.query(`SELECT setval(pg_get_serial_sequence('${tabla}', 'id'), COALESCE((SELECT MAX(id) FROM ${tabla}), 1))`);
  }

  console.log('Seed PostgreSQL completado correctamente.');
  await pool.end();
}

seed().catch((err) => {
  console.error('Error en seed:', err);
  process.exit(1);
});
