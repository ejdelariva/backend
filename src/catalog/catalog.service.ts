import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

@Injectable()
export class CatalogService {
  constructor(private readonly db: DatabaseService) {}

  private pool() {
    return this.db.getPool();
  }

  async getCategories() {
    const [rows] = await this.pool().execute<RowDataPacket[]>(
      'SELECT * FROM category WHERE is_active = TRUE ORDER BY category_name',
    );
    return rows;
  }

  async createCategory(data: { category_name: string; description?: string | null }) {
    const [res] = await this.pool().execute<ResultSetHeader>(
      'INSERT INTO category (category_name, description) VALUES (?, ?)',
      [data.category_name, data.description ?? null],
    );
    return {
      category_id: res.insertId,
      category_name: data.category_name,
      description: data.description ?? null,
      is_active: true,
    };
  }

  async getProducts() {
    const [rows] = await this.pool().execute<RowDataPacket[]>(
      `SELECT p.*, c.category_name, COALESCE(i.quantity, 0) AS stock_quantity
       FROM product p
       JOIN category c ON c.category_id = p.category_id
       LEFT JOIN inventory i ON i.product_id = p.product_id
       WHERE p.is_active = TRUE
       ORDER BY p.created_at DESC`,
    );
    return rows;
  }

  async getProductById(productId: number) {
    const [rows] = await this.pool().execute<RowDataPacket[]>(
      `SELECT p.*, c.category_name, COALESCE(i.quantity, 0) AS stock_quantity
       FROM product p
       JOIN category c ON c.category_id = p.category_id
       LEFT JOIN inventory i ON i.product_id = p.product_id
       WHERE p.product_id = ?`,
      [productId],
    );
    if (!rows[0]) throw new NotFoundException('Product not found');
    return rows[0];
  }

  async createProduct(data: {
    product_code: string;
    product_name: string;
    description?: string | null;
    price: number;
    category_id: number;
    image_url?: string | null;
    initial_quantity?: number;
  }) {
    const conn = await this.pool().getConnection();
    try {
      await conn.beginTransaction();
      const [res] = await conn.execute<ResultSetHeader>(
        `INSERT INTO product
         (product_code, product_name, description, price, category_id, image_url)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          data.product_code,
          data.product_name,
          data.description ?? null,
          data.price,
          data.category_id,
          data.image_url ?? null,
        ],
      );
      const productId = res.insertId;
      await conn.execute(
        'INSERT INTO inventory (product_id, quantity) VALUES (?, ?)',
        [productId, data.initial_quantity ?? 0],
      );
      await conn.commit();
      return this.getProductById(productId);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async setInventoryQuantity(productId: number, quantity: number) {
    await this.pool().execute(
      `INSERT INTO inventory (product_id, quantity)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE quantity = VALUES(quantity)`,
      [productId, quantity],
    );
    return this.getProductById(productId);
  }
}