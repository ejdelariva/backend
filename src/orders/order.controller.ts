import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Request,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OrdersService } from './order.service';

@UseGuards(JwtAuthGuard)
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  async myOrders(@Request() req: any) {
    const userId = req.user.userId ?? req.user.id;
    return this.ordersService.getOrdersByUserId(userId);
  }

  @Get(':orderId')
  async myOrder(@Request() req: any, @Param('orderId') orderId: string) {
    const userId = req.user.userId ?? req.user.id;
    return this.ordersService.getOrderById(userId, Number(orderId));
  }

  @Post('checkout')
  async checkout(
    @Request() req: any,
    @Body()
    body: {
      address_id?: number;
      recipient_name?: string;
      recipient_phone?: string | null;
      delivery_address?: string;
      city?: string;
      province?: string | null;
      postal_code?: string | null;
      country?: string;
      payment_method: string;
      transaction_ref?: string | null;
      shipping_fee?: number;
      discount_amount?: number;
      notes?: string | null;
    },
  ) {
    const userId = req.user.userId ?? req.user.id;
    return this.ordersService.checkout(userId, body);
  }

  @Patch(':orderId/payment-status')
  async updatePaymentStatus(
    @Param('orderId') orderId: string,
    @Body() body: { payment_status: string; order_status?: string },
  ) {
    return this.ordersService.updatePaymentStatus(+orderId, body);
  }

  @Patch(':orderId/delivery-status')
  async updateDeliveryStatus(
    @Param('orderId') orderId: string,
    @Body()
    body: {
      delivery_status: string;
      tracking_number?: string | null;
      delivery_date?: string | null;
    },
  ) {
    return this.ordersService.updateDeliveryStatus(+orderId, body);
  }
}
