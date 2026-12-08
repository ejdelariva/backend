import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  UseGuards,
  Request,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CartService } from './cart.service';

@UseGuards(JwtAuthGuard)
@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  async getCart(@Request() req: any) {
    const userId = req.user.userId ?? req.user.id;
    return this.cartService.getCartByUserId(userId);
  }

  @Post('items')
  async addItem(
    @Request() req: any,
    @Body() body: { product_id: number; quantity?: number },
  ) {
    const userId = req.user.userId ?? req.user.id;
    return this.cartService.addOrUpdateItem(
      userId,
      body.product_id,
      body.quantity ?? 1,
    );
  }

  @Delete('items/:productId')
  async removeItem(
    @Request() req: any,
    @Param('productId') productId: string,
  ) {
    const userId = req.user.userId ?? req.user.id;
    return this.cartService.removeItem(userId, +productId);
  }
}