import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../../users/users.service';
import type { JwtPayload } from '../types/authenticated-user.interface';

interface RequestWithRefreshToken extends Request {
  body: { refreshToken?: string };
}

@Injectable()
export class JwtRefreshStrategy extends PassportStrategy(
  Strategy,
  'jwt-refresh',
) {
  constructor(
    private readonly configService: ConfigService,
    private readonly usersService: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromBodyField('refreshToken'),
      ignoreExpiration: false,
      passReqToCallback: true,
      secretOrKey: configService.get<string>('jwt.refreshSecret')!,
    });
  }

  async validate(req: RequestWithRefreshToken, payload: JwtPayload) {
    const refreshToken = req.body?.refreshToken;
    const user = await this.usersService.findByEmail(payload.email);

    if (!user || !user.refreshTokenHash || !refreshToken) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const matches = await bcrypt.compare(refreshToken, user.refreshTokenHash);
    if (!matches) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    return { userId: user.id, email: user.email, role: user.role };
  }
}
