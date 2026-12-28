import { Injectable } from '@nestjs/common';
import * as oidc from 'openid-client';
import { env } from '../../../config/env.js';
import { GoogleOAuth, type OAuthProfile, type OAuthRequest } from '../domain/ports.js';

const ISSUER = new URL('https://accounts.google.com');
const CALLBACK_URL = new URL('/api/v1/auth/google/callback', env.WEB_URL);

@Injectable()
export class OpenIdGoogleOAuth extends GoogleOAuth {
  readonly enabled = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
  private config: oidc.Configuration | null = null;

  async start(): Promise<{ url: string; request: OAuthRequest }> {
    const request = {
      state: oidc.randomState(),
      nonce: oidc.randomNonce(),
      codeVerifier: oidc.randomPKCECodeVerifier(),
    };
    const url = oidc.buildAuthorizationUrl(await this.discover(), {
      redirect_uri: CALLBACK_URL.href,
      scope: 'openid email profile',
      prompt: 'select_account', // ikkinchi hisob qo'shilganda Google birinchisini o'zi tanlab qo'ymasin
      state: request.state,
      nonce: request.nonce,
      code_challenge: await oidc.calculatePKCECodeChallenge(request.codeVerifier),
      code_challenge_method: 'S256',
    });
    return { url: url.href, request };
  }

  async finish(callbackQuery: string, request: OAuthRequest): Promise<OAuthProfile> {
    const url = new URL(CALLBACK_URL);
    url.search = callbackQuery;
    const tokens = await oidc.authorizationCodeGrant(await this.discover(), url, {
      expectedState: request.state,
      expectedNonce: request.nonce,
      pkceCodeVerifier: request.codeVerifier,
      idTokenExpected: true,
    });
    const claims = tokens.claims();
    if (!claims || typeof claims.email !== 'string' || claims.email_verified !== true) {
      throw new Error('Google tasdiqlangan email qaytarmadi');
    }
    const name = typeof claims.name === 'string' ? claims.name : '';
    return { subject: claims.sub, email: claims.email, name };
  }

  private async discover(): Promise<oidc.Configuration> {
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) throw new Error('Google sozlanmagan');
    this.config ??= await oidc.discovery(ISSUER, env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET);
    return this.config;
  }
}
