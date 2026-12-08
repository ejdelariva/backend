import { Controller, Get, Post, Put, Body, Param } from '@nestjs/common';
import { CatalogService } from './catalog.service';

@Controller()
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get('categories')
  async getCategories() {
    return this.catalogService.getCategories();
  }

  @Post('categories')
  async createCategory(
    @Body() body: { category_name: string; description?: string | null },
  ) {
    return this.catalogService.createCategory(body);
  }

  @Get('products')
  async getProducts() {
    return this.catalogService.getProducts();
  }

  @Get('products/:id')
  async getProduct(@Param('id') id: string) {
    return this.catalogService.getProductById(+id);
  }

  @Post('products')
  async createProduct(
    @Body()
    body: {
      product_code: string;
      product_name: string;
      description?: string | null;
      price: number;
      category_id: number;
      image_url?: string | null;
      initial_quantity?: number;
    },
  ) {
    return this.catalogService.createProduct(body);
  }

  @Put('inventory/:productId')
  async setInventory(
    @Param('productId') productId: string,
    @Body() body: { quantity: number },
  ) {
    return this.catalogService.setInventoryQuantity(+productId, body.quantity);
  }
}