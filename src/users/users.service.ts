import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { RowDataPacket, ResultSetHeader } from 'mysql2';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class UsersService {
  constructor(private readonly db: DatabaseService) {}

  private pool() {
    return this.db.getPool();
  }

  async createUser(username: string, password: string, role = 'user') {
    const hashed = await bcrypt.hash(password, 10);
    const [result] = await this.pool().execute<ResultSetHeader>(
      'INSERT INTO users (username, password, role) VALUES (?, ?, ?)',
      [username, hashed, role],
    );
    return {
      id: result.insertId,
      username,
      role,
      is_active: true,
    };
  }

  async findByUsername(username: string) {
    const [rows] = await this.pool().execute<RowDataPacket[]>(
      'SELECT id, username, password, role, refresh_token, is_active FROM users WHERE username = ?',
      [username],
    );
    return rows[0];
  }

  async findById(id: number) {
    const [rows] = await this.pool().execute<RowDataPacket[]>(
      'SELECT id, username, role, is_active, created_at, updated_at FROM users WHERE id = ?',
      [id],
    );
    return rows[0];
  }

  async getAll() {
    const [rows] = await this.pool().execute<RowDataPacket[]>(
      'SELECT id, username, role, is_active, created_at, updated_at FROM users',
    );
    return rows;
  }

  async updateUser(
    id: number,
    partial: {
      username?: string;
      password?: string;
      role?: string;
      is_active?: boolean;
    },
  ) {
    const fields: string[] = [];
    const values: any[] = [];

    if (partial.username !== undefined) {
      fields.push('username = ?');
      values.push(partial.username);
    }
    if (partial.password !== undefined) {
      const hashed = await bcrypt.hash(partial.password, 10);
      fields.push('password = ?');
      values.push(hashed);
    }
    if (partial.role !== undefined) {
      fields.push('role = ?');
      values.push(partial.role);
    }
    if (partial.is_active !== undefined) {
      fields.push('is_active = ?');
      values.push(partial.is_active);
    }

    if (fields.length === 0) return this.findById(id);

    values.push(id);
    await this.pool().execute(
      `UPDATE users SET ${fields.join(', ')} WHERE id = ?`,
      values,
    );
    return this.findById(id);
  }

  async deleteUser(id: number) {
    const [res] = await this.pool().execute<ResultSetHeader>(
      'DELETE FROM users WHERE id = ?',
      [id],
    );
    return res.affectedRows > 0;
  }

  async setRefreshToken(id: number, refreshToken: string | null) {
    await this.pool().execute(
      'UPDATE users SET refresh_token = ? WHERE id = ?',
      [refreshToken, id],
    );
  }

  async findByRefreshToken(refreshToken: string) {
    const [rows] = await this.pool().execute<RowDataPacket[]>(
      'SELECT id, username, role, is_active FROM users WHERE refresh_token = ?',
      [refreshToken],
    );
    return rows[0];
  }
}