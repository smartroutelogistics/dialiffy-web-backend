import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, VerifyCallback, Profile } from 'passport-google-oauth20';
import { TAllConfig } from '@/libs/common/configs/env/config-types';

export interface GoogleUser {
  email: string;
  firstName: string;
  lastName: string;
  picture: string;
  providerId: string;
}

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(private readonly configService: ConfigService<TAllConfig>) {
    const isProduction =
      configService.get('app.env', { infer: true }) === 'production';
    const callbackURL = isProduction
      ? configService.get('oauth.google.prod_redirect_uri', { infer: true })
      : configService.get('oauth.google.local_redirect_uri', { infer: true });

    super({
      clientID: configService.get('oauth.google.client_id', { infer: true }),
      clientSecret: configService.get('oauth.google.client_secret', {
        infer: true,
      }),
      callbackURL:
        configService.get('app.url', { infer: true }) +
        configService.get('app.apiPrefix', { infer: true }) +
        '/auth/google/callback',
      scope: ['email', 'profile'],
    });
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: Profile,
    done: VerifyCallback,
  ): Promise<void> {
    const { name, emails, photos, id } = profile;

    const user: GoogleUser = {
      email: emails?.[0]?.value || '',
      firstName: name?.givenName || '',
      lastName: name?.familyName || '',
      picture: photos?.[0]?.value || '',
      providerId: id,
    };

    done(null, user);
  }
}
