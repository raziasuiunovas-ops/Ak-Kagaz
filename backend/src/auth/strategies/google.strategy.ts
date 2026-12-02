import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Profile, Strategy } from 'passport-google-oauth20';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(config: ConfigService) {
    const nodeEnv = config.get<string>('NODE_ENV');
    const isProduction = nodeEnv === 'production';
    
    const baseUrl = isProduction
      ? config.get<string>('NEXT_PUBLIC_SITE_URL') || 'https://ak-kagaz.vercel.app'
      : config.get<string>('NEXT_PUBLIC_APP_URL') || 'http://localhost:4000';
    
    const callbackURL = config.get<string>('GOOGLE_CALLBACK_URL') 
      || `${baseUrl}/api/auth/google/callback`;

    const clientID = config.get<string>('GOOGLE_CLIENT_ID');
    const clientSecret = config.get<string>('GOOGLE_CLIENT_SECRET');

    // Debug logging
    console.log('[GoogleStrategy] Environment:', nodeEnv);
    console.log('[GoogleStrategy] Base URL:', baseUrl);
    console.log('[GoogleStrategy] Callback URL:', callbackURL);
    console.log('[GoogleStrategy] Client ID exists:', !!clientID);
    console.log('[GoogleStrategy] Client Secret exists:', !!clientSecret);
    console.log('[GoogleStrategy] Client ID value:', clientID?.substring(0, 20) + '...');
    
    if (!clientID || !clientSecret) {
      throw new Error('Google OAuth credentials not configured in environment variables');
    }

    super({
      clientID,
      clientSecret,
      callbackURL,
      scope: ['email', 'profile'],
    });
  }

  validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
  ) {
    const email = profile.emails?.[0];
    if (!email?.value || !email.verified) {
      return null;
    }

    const [firstName, ...lastNameParts] = (profile.displayName || '').split(' ');
    return {
      providerAccountId: profile.id,
      email: email.value.toLowerCase(),
      emailVerified: true,
      firstName: firstName || '',
      lastName: lastNameParts.join(' '),
      avatarUrl: profile.photos?.[0]?.value,
    };
  }
}
  }

  validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
  ) {
    const email = profile.emails?.[0];
    if (!email?.value || !email.verified) {
      return null;
    }

    const [firstName, ...lastNameParts] = (profile.displayName || '').split(' ');
    return {
      providerAccountId: profile.id,
      email: email.value.toLowerCase(),
      emailVerified: true,
      firstName: firstName || '',
      lastName: lastNameParts.join(' '),
      avatarUrl: profile.photos?.[0]?.value,
    };
  }
}
