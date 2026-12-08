import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards, NotFoundException,} from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  async getAll() {
    return this.usersService.getAll();
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  async getOne(@Param('id') id: string) {
    const user = await this.usersService.findById(+id);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  @Post()
  async create(
    @Body() body: { username: string; password: string; role?: string },
  ) {
    return this.usersService.createUser(
      body.username,
      body.password,
      body.role ?? 'user',
    );
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id')
  async update(
    @Param('id') id: string,
    @Body()
    body: {
      username?: string;
      password?: string;
      role?: string;
      is_active?: boolean;
    },
  ) {
    return this.usersService.updateUser(+id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  async remove(@Param('id') id: string) {
    const deleted = await this.usersService.deleteUser(+id);
    if (!deleted) throw new NotFoundException('User not found');
    return { deleted: true };
  }
}