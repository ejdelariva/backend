import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { CustomersModule } from '../customer/customer.module';
import { OrdersController } from './order.controller';
import { OrdersService } from './order.service';

@Module({
  imports: [DatabaseModule, CustomersModule],
  controllers: [OrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}