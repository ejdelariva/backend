import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { CustomersService } from '../customer/customer.service';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

@Injectable()
export class OrdersService {
  constructor(
    private readonly db: DatabaseService,
    private readonly customersService: CustomersService,
  ) {}

  private pool() {
    return this.db.getPool();
  }

  async getOrdersByUserId(userId: number) {
    const customer = await this.customersService.getByUserId(userId);
    if (!customer) return [];

    const [orders] = await this.pool().execute<RowDataPacket[]>(
      `SELECT o.*, p.payment_method, p.payment_status, p.transaction_ref,
              d.delivery_status, d.tracking_number, d.delivery_address, d.city
       FROM orders o
       LEFT JOIN payment p ON p.order_id = o.order_id
       LEFT JOIN delivery d ON d.order_id = o.order_id
       WHERE o.customer_id = ?
       ORDER BY o.order_date DESC`,
      [customer.customer_id],
    );
    return orders;
  }

  async getOrderById(userId: number, orderId: number) {
    const customer = await this.customersService.getByUserId(userId);
    if (!customer) {
      throw new NotFoundException('Customer profile not found');
    }

    const [orders] = await this.pool().execute<RowDataPacket[]>(
      `SELECT o.*, p.payment_method, p.payment_status, p.transaction_ref,
              d.delivery_status, d.tracking_number, d.delivery_address, d.city,
              d.province, d.postal_code, d.country
       FROM orders o
       LEFT JOIN payment p ON p.order_id = o.order_id
       LEFT JOIN delivery d ON d.order_id = o.order_id
       WHERE o.customer_id = ? AND o.order_id = ?`,
      [customer.customer_id, orderId],
    );

    if (!orders[0]) throw new NotFoundException('Order not found');

    const [items] = await this.pool().execute<RowDataPacket[]>(
      `SELECT oi.product_id, oi.quantity, oi.unit_price,
              p.product_name, p.product_code, p.image_url,
              (oi.quantity * oi.unit_price) AS line_total
       FROM order_item oi
       JOIN product p ON p.product_id = oi.product_id
       WHERE oi.order_id = ?`,
      [orderId],
    );

    return { ...orders[0], items };
  }

  async checkout(userId: number, payload: any) {
    const customer = await this.customersService.getByUserId(userId);
    if (!customer) {
      throw new NotFoundException('Customer profile not found');
    }

    const conn = await this.pool().getConnection();
    try {
      await conn.beginTransaction();

      const [cartRows] = await conn.execute<RowDataPacket[]>(
        'SELECT cart_id FROM cart WHERE customer_id = ?',
        [customer.customer_id],
      );
      if (!cartRows[0]) {
        throw new BadRequestException('Cart is empty');
      }
      const cartId = cartRows[0].cart_id;

      const [items] = await conn.execute<RowDataPacket[]>(
        `SELECT ci.product_id, ci.quantity, p.price, p.product_name,
                COALESCE(i.quantity, 0) AS stock_qty
         FROM cart_item ci
         JOIN product p ON p.product_id = ci.product_id
         LEFT JOIN inventory i ON i.product_id = ci.product_id
         WHERE ci.cart_id = ?
         FOR UPDATE`,
        [cartId],
      );

      if (items.length === 0) {
        throw new BadRequestException('Cart has no items');
      }

      let subtotal = 0;
      for (const item of items) {
        if (item.stock_qty < item.quantity) {
          throw new BadRequestException(
            `Insufficient stock for ${item.product_name}`,
          );
        }
        subtotal += Number(item.price) * Number(item.quantity);
      }

      const shippingFee = Number(payload.shipping_fee ?? 0);
      const discountAmount = Number(payload.discount_amount ?? 0);
      const totalAmount = Math.max(0, subtotal + shippingFee - discountAmount);

      let addr = payload;
      if (payload.address_id) {
        const [addrRows] = await conn.execute<RowDataPacket[]>(
          'SELECT * FROM customer_address WHERE address_id = ? AND customer_id = ?',
          [payload.address_id, customer.customer_id],
        );
        if (!addrRows[0]) {
          throw new NotFoundException('Saved address not found');
        }
        addr = addrRows[0];
      }

      const [orderRes] = await conn.execute<ResultSetHeader>(
        `INSERT INTO orders
         (customer_id, order_status, subtotal, shipping_fee, discount_amount, total_amount, notes)
         VALUES (?, 'Pending', ?, ?, ?, ?, ?)`,
        [
          customer.customer_id,
          subtotal,
          shippingFee,
          discountAmount,
          totalAmount,
          payload.notes ?? null,
        ],
      );
      const orderId = orderRes.insertId;

      for (const item of items) {
        await conn.execute(
          `INSERT INTO order_item (order_id, product_id, quantity, unit_price)
           VALUES (?, ?, ?, ?)`,
          [orderId, item.product_id, item.quantity, item.price],
        );
        await conn.execute(
          'UPDATE inventory SET quantity = quantity - ? WHERE product_id = ?',
          [item.quantity, item.product_id],
        );
      }

      await conn.execute(
        `INSERT INTO payment
         (order_id, payment_method, payment_amount, payment_status, transaction_ref)
         VALUES (?, ?, ?, 'Pending', ?)`,
        [
          orderId,
          payload.payment_method,
          totalAmount,
          payload.transaction_ref ?? null,
        ],
      );

      await conn.execute(
        `INSERT INTO delivery
         (order_id, recipient_name, recipient_phone, delivery_address, city, province, postal_code, country, delivery_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`,
        [
          orderId,
          addr.recipient_name ?? customer.customer_name,
          addr.recipient_phone ?? addr.phone ?? customer.phone ?? null,
          addr.delivery_address ?? addr.address_line,
          addr.city,
          addr.province ?? null,
          addr.postal_code ?? null,
          addr.country ?? 'Philippines',
        ],
      );

      await conn.execute('DELETE FROM cart_item WHERE cart_id = ?', [cartId]);

      await conn.commit();
      return {
        order_id: orderId,
        subtotal,
        shipping_fee: shippingFee,
        discount_amount: discountAmount,
        total_amount: totalAmount,
        order_status: 'Pending',
      };
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async updatePaymentStatus(
    orderId: number,
    data: { payment_status: string; order_status?: string },
  ) {
    await this.pool().execute(
      'UPDATE payment SET payment_status = ? WHERE order_id = ?',
      [data.payment_status, orderId],
    );
    if (data.order_status) {
      await this.pool().execute(
        'UPDATE orders SET order_status = ? WHERE order_id = ?',
        [data.order_status, orderId],
      );
    }
    return { order_id: orderId, ...data };
  }

  async updateDeliveryStatus(
    orderId: number,
    data: {
      delivery_status: string;
      tracking_number?: string | null;
      delivery_date?: string | null;
    },
  ) {
    await this.pool().execute(
      `UPDATE delivery
       SET delivery_status = ?,
           tracking_number = COALESCE(?, tracking_number),
           delivery_date = COALESCE(?, delivery_date)
       WHERE order_id = ?`,
      [
        data.delivery_status,
        data.tracking_number ?? null,
        data.delivery_date ?? null,
        orderId,
      ],
    );
    return { order_id: orderId, ...data };
  }
}
