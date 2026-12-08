import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { CustomersService } from '../customer/customer.service';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

@Injectable()
export class CartService {
  constructor(
    private readonly db: DatabaseService,
    private readonly customersService: CustomersService,
  ) {}

  private pool() {
    return this.db.getPool();
  }

  async ensureCart(customerId: number): Promise<number> {
    const [rows] = await this.pool().execute<RowDataPacket[]>(
      'SELECT cart_id FROM cart WHERE customer_id = ?',
      [customerId],
    );
    if (rows[0]) return rows[0].cart_id;

    const [res] = await this.pool().execute<ResultSetHeader>(
      'INSERT INTO cart (customer_id) VALUES (?)',
      [customerId],
    );
    return res.insertId;
  }

  async getCartByUserId(userId: number) {
    const customer = await this.customersService.getByUserId(userId);
    if (!customer) throw new NotFoundException('Customer profile not found');

    const cartId = await this.ensureCart(customer.customer_id);
    const [items] = await this.pool().execute<RowDataPacket[]>(
      `SELECT ci.cart_item_id, ci.product_id, ci.quantity, ci.added_at,
              p.product_name, p.product_code, p.price, p.image_url,
              (ci.quantity * p.price) AS line_total
       FROM cart_item ci
       JOIN product p ON p.product_id = ci.product_id
       WHERE ci.cart_id = ?`,
      [cartId],
    );
    return { cart_id: cartId, customer_id: customer.customer_id, items };
  }

  async addOrUpdateItem(userId: number, productId: number, quantity: number) {
    const customer = await this.customersService.getByUserId(userId);
    if (!customer) throw new NotFoundException('Customer profile not found');

    const cartId = await this.ensureCart(customer.customer_id);
    await this.pool().execute(
      `INSERT INTO cart_item (cart_id, product_id, quantity)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE quantity = VALUES(quantity)`,
      [cartId, productId, quantity],
    );
    return this.getCartByUserId(userId);
  }

  async removeItem(userId: number, productId: number) {
    const customer = await this.customersService.getByUserId(userId);
    if (!customer) throw new NotFoundException('Customer profile not found');

    const cartId = await this.ensureCart(customer.customer_id);
    await this.pool().execute(
      'DELETE FROM cart_item WHERE cart_id = ? AND product_id = ?',
      [cartId, productId],
    );
    return this.getCartByUserId(userId);
  }
}