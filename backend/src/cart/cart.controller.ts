import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards, Request, HttpCode, HttpStatus } from '@nestjs/common';
import { CartService } from './cart.service';
import { AddBundleToCartDto, AddToCartDto, UpdateCartItemDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  async getCart(@Request() req: any) {
    return this.cartService.getOrCreateCart(req.user.userId);
  }

  @Get('session/:sessionId')
  async getSessionCart(@Param('sessionId') sessionId: string) {
    return this.cartService.getSessionCart(sessionId);
  }

  @Post('session/:sessionId/bundle')
  async addSessionBundle(@Param('sessionId') sessionId: string, @Body() dto: AddBundleToCartDto) {
    return this.cartService.addBundle(dto, undefined, sessionId);
  }

  @Post('items')
  @UseGuards(JwtAuthGuard)
  async addItem(@Body() dto: AddToCartDto, @Request() req: any) {
    return this.cartService.addItem(dto, req.user.userId);
  }

  @Post('bundle')
  @UseGuards(JwtAuthGuard)
  async addBundle(@Body() dto: AddBundleToCartDto, @Request() req: any) {
    return this.cartService.addBundle(dto, req.user.userId);
  }

  @Post('session/:sessionId/items')
  async addSessionItem(@Param('sessionId') sessionId: string, @Body() dto: AddToCartDto) {
    return this.cartService.addSessionItem(sessionId, dto);
  }

  @Put(':cartId/items/:itemId')
  @UseGuards(JwtAuthGuard)
  async updateItem(@Param('cartId') cartId: string, @Param('itemId') itemId: string, @Body() dto: UpdateCartItemDto) {
    return this.cartService.updateItem(cartId, itemId, dto);
  }

  @Put('session/:sessionId/items/:itemId')
  async updateSessionItem(@Param('sessionId') sessionId: string, @Param('itemId') itemId: string, @Body() dto: UpdateCartItemDto) {
    return this.cartService.updateSessionItem(sessionId, itemId, dto);
  }

  @Delete(':cartId/items/:itemId')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeItem(@Param('cartId') cartId: string, @Param('itemId') itemId: string) {
    await this.cartService.removeItem(cartId, itemId);
  }

  @Delete('session/:sessionId/items/:itemId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeSessionItem(@Param('sessionId') sessionId: string, @Param('itemId') itemId: string) {
    await this.cartService.removeSessionItem(sessionId, itemId);
  }

  @Delete(':cartId')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async clearCart(@Param('cartId') cartId: string) {
    await this.cartService.clearCart(cartId);
  }
}
