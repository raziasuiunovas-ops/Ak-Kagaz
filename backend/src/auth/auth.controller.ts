import {
  Controller,
  Post,
  Body,
  Get,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
  Inject,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthGuard } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { Response } from 'express';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RequestPasswordResetDto } from './dto/request-password-reset.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { AdminLoginDto } from './dto/admin-login.dto';
import { Verify2FADto } from './dto/verify-2fa.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(
    @Inject(AuthService) private readonly authService: AuthService,
    @Inject(ConfigService) private readonly config: ConfigService,
  ) {}

  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 60000 } }) // 5 registrations per minute
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @Throttle({ default: { limit: 10, ttl: 60000 } }) // 10 login attempts per minute
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto, @Request() req: any) {
    const ipAddress = req.ip || req.connection?.remoteAddress;
    const userAgent = req.headers['user-agent'];
    return this.authService.login(dto, ipAddress, userAgent);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getProfile(@Request() req: any) {
    return this.authService.getUserById(req.user.userId);
  }

  @Post('password-reset/request')
  @Throttle({ default: { limit: 3, ttl: 60000 } }) // 3 password reset requests per minute
  @HttpCode(HttpStatus.OK)
  async requestPasswordReset(@Body() dto: RequestPasswordResetDto) {
    return this.authService.requestPasswordReset(dto.email);
  }

  @Post('password-reset/confirm')
  @Throttle({ default: { limit: 5, ttl: 60000 } }) // 5 password reset confirmations per minute
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto.token, dto.newPassword);
  }

  @Get('google')
  @UseGuards(AuthGuard('google'))
  async googleLogin() {
    // Passport redirects to Google.
  }

  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  async googleCallback(@Request() req: any, @Res() res: Response) {
    try {
      // Check if user data exists
      if (!req.user) {
        const frontendUrl = this.getFrontendUrl();
        return res.redirect(`${frontendUrl}/auth?tab=login&error=google_auth_failed&reason=no_user_data`);
      }

      const result = await this.authService.loginWithGoogle(req.user);
      const frontendUrl = this.getFrontendUrl();

      if ('requires2FA' in result && result.userId) {
        return res.redirect(`${frontendUrl}/login?oauth2fa=${encodeURIComponent(result.userId)}`);
      }

      if ('token' in result && result.token) {
        return res.redirect(`${frontendUrl}/auth/google/callback#token=${encodeURIComponent(result.token)}`);
      }

      return res.redirect(`${frontendUrl}/auth?tab=login&error=google_auth_failed&reason=no_token`);
    } catch (error) {
      console.error('[GoogleCallback] Error:', error);
      const frontendUrl = this.getFrontendUrl();
      const errorMessage = error instanceof Error ? error.message : 'unknown_error';
      return res.redirect(`${frontendUrl}/auth?tab=login&error=google_auth_failed&reason=${encodeURIComponent(errorMessage)}`);
    }
  }

  private getFrontendUrl(): string {
    const nodeEnv = this.config.get<string>('NODE_ENV');
    const isProduction = nodeEnv === 'production';
    return isProduction
      ? this.config.get<string>('NEXT_PUBLIC_SITE_URL') || 'https://ak-kagaz.vercel.app'
      : this.config.get<string>('NEXTAUTH_URL') || 'http://localhost:3000';
  }

  @Post('verify-2fa')
  @Throttle({ default: { limit: 5, ttl: 60000 } }) // 5 2FA attempts per minute
  @HttpCode(HttpStatus.OK)
  async verify2FA(@Body() dto: Verify2FADto) {
    return this.authService.adminVerify2FA(dto.userId, dto.code);
  }

  // ============================================================
  // ADMIN AUTHENTICATION WITH 2FA
  // ============================================================

  @Post('admin/login')
  @Throttle({ default: { limit: 5, ttl: 60000 } }) // 5 admin login attempts per minute (stricter)
  @HttpCode(HttpStatus.OK)
  async adminLogin(
    @Body() dto: AdminLoginDto,
    @Request() req: any,
  ) {
    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.headers['user-agent'];
    
    return this.authService.adminLogin(dto, ipAddress, userAgent);
  }

  @Post('admin/verify-2fa')
  @Throttle({ default: { limit: 5, ttl: 60000 } }) // 5 admin 2FA attempts per minute
  @HttpCode(HttpStatus.OK)
  async adminVerify2FA(@Body() dto: Verify2FADto) {
    return this.authService.adminVerify2FA(dto.userId, dto.code);
  }
}
