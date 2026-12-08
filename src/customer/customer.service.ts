import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

@Injectable()
export class CustomersService {
  constructor(private readonly db: DatabaseService) {}

  private pool() {
    return this.db.getPool();
  }

  async getByUserId(userId: number) {
    const [rows] = await this.pool().execute<RowDataPacket[]>(
      'SELECT * FROM customer WHERE user_id = ?',
      [userId],
    );
    return rows[0] ?? null;
  }

  async upsertProfile(
    userId: number,
    data: {
      customer_name: string;
      email?: string | null;
      phone?: string | null;
      is_profile_completed?: boolean;
    },
  ) {
    const completed = data.is_profile_completed ?? true;
    await this.pool().execute<ResultSetHeader>(
      `INSERT INTO customer (user_id, customer_name, email, phone, is_profile_completed)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         customer_name = VALUES(customer_name),
         email = VALUES(email),
         phone = VALUES(phone),
         is_profile_completed = VALUES(is_profile_completed)`,
      [
        userId,
        data.customer_name,
        data.email ?? null,
        data.phone ?? null,
        completed,
      ],
    );
    return this.getByUserId(userId);
  }

  private async requireCustomerId(userId: number): Promise<number> {
    const customer = await this.getByUserId(userId);
    if (!customer) {
      throw new NotFoundException('Customer profile not found; complete profile first');
    }
    return customer.customer_id;
  }

  async getAddresses(userId: number) {
    const customerId = await this.requireCustomerId(userId);
    const [rows] = await this.pool().execute<RowDataPacket[]>(
      'SELECT * FROM customer_address WHERE customer_id = ? ORDER BY is_default DESC, address_id DESC',
      [customerId],
    );
    return rows;
  }

  async addAddress(userId: number, data: any) {
    const customerId = await this.requireCustomerId(userId);
    if (data.is_default) {
      await this.pool().execute(
        'UPDATE customer_address SET is_default = FALSE WHERE customer_id = ?',
        [customerId],
      );
    }
    const [res] = await this.pool().execute<ResultSetHeader>(
      `INSERT INTO customer_address
       (customer_id, label, recipient_name, phone, address_line, city, province, postal_code, country, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        customerId,
        data.label ?? 'Home',
        data.recipient_name,
        data.phone ?? null,
        data.address_line,
        data.city,
        data.province ?? null,
        data.postal_code ?? null,
        data.country ?? 'Philippines',
        data.is_default ?? false,
      ],
    );
    return { address_id: res.insertId, customer_id: customerId, ...data };
  }

  async updateAddress(userId: number, addressId: number, data: any) {
    const customerId = await this.requireCustomerId(userId);
    if (data.is_default) {
      await this.pool().execute(
        'UPDATE customer_address SET is_default = FALSE WHERE customer_id = ?',
        [customerId],
      );
    }
    await this.pool().execute(
      `UPDATE customer_address
       SET label = COALESCE(?, label),
           recipient_name = COALESCE(?, recipient_name),
           phone = COALESCE(?, phone),
           address_line = COALESCE(?, address_line),
           city = COALESCE(?, city),
           province = COALESCE(?, province),
           postal_code = COALESCE(?, postal_code),
           country = COALESCE(?, country),
           is_default = COALESCE(?, is_default)
       WHERE address_id = ? AND customer_id = ?`,
      [
        data.label,
        data.recipient_name,
        data.phone,
        data.address_line,
        data.city,
        data.province,
        data.postal_code,
        data.country,
        data.is_default,
        addressId,
        customerId,
      ],
    );
    return this.getAddresses(userId);
  }

  async deleteAddress(userId: number, addressId: number) {
    const customerId = await this.requireCustomerId(userId);
    const [res] = await this.pool().execute<ResultSetHeader>(
      'DELETE FROM customer_address WHERE address_id = ? AND customer_id = ?',
      [addressId, customerId],
    );
    return { deleted: res.affectedRows > 0 };
  }
}