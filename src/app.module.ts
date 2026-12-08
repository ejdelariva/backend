import { Module } from '@nestjs/common';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { DatabaseModule } from './database/database.module';
import { CustomersModule } from './customer/customer.module';
import { CatalogModule } from './catalog/catalog.module';
import { CartModule } from './cart/cart.module';
import { OrdersModule } from './orders/order.module';

@Module({
  imports: [DatabaseModule, UsersModule, AuthModule, CustomersModule, CatalogModule, CartModule, OrdersModule],
})
export class AppModule {}
