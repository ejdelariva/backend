import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
  Request,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CustomersService } from './customer.service';

@UseGuards(JwtAuthGuard)
@Controller('customers')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Get('me')
  async getMyProfile(@Request() req: any) {
    return this.customersService.getByUserId(req.user.userId ?? req.user.id);
  }

  @Post('profile')
  async saveProfile(
    @Request() req: any,
    @Body()
    body: {
      customer_name: string;
      email?: string | null;
      phone?: string | null;
      is_profile_completed?: boolean;
    },
  ) {
    const userId = req.user.userId ?? req.user.id;
    return this.customersService.upsertProfile(userId, body);
  }

  @Get('me/addresses')
  async getMyAddresses(@Request() req: any) {
    const userId = req.user.userId ?? req.user.id;
    return this.customersService.getAddresses(userId);
  }

  @Post('me/addresses')
  async addAddress(
    @Request() req: any,
    @Body()
    body: {
      label?: string;
      recipient_name: string;
      phone?: string | null;
      address_line: string;
      city: string;
      province?: string | null;
      postal_code?: string | null;
      country?: string;
      is_default?: boolean;
    },
  ) {
    const userId = req.user.userId ?? req.user.id;
    return this.customersService.addAddress(userId, body);
  }

  @Put('me/addresses/:addressId')
  async updateAddress(
    @Request() req: any,
    @Param('addressId') addressId: string,
    @Body() body: any,
  ) {
    const userId = req.user.userId ?? req.user.id;
    return this.customersService.updateAddress(userId, +addressId, body);
  }

  @Delete('me/addresses/:addressId')
  async deleteAddress(
    @Request() req: any,
    @Param('addressId') addressId: string,
  ) {
    const userId = req.user.userId ?? req.user.id;
    return this.customersService.deleteAddress(userId, +addressId);
  }
}