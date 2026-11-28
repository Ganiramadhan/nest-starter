import { ApiProperty } from '@nestjs/swagger';
import type { TokenPair } from '../application/token-issuer';

export class TokenResponse {
  @ApiProperty()
  accessToken: string;

  @ApiProperty()
  refreshToken: string;

  @ApiProperty({ enum: ['Bearer'] })
  tokenType: 'Bearer';

  @ApiProperty({ description: 'Access token lifetime in seconds' })
  expiresIn: number;
}

export const toTokenResponse = (pair: TokenPair): TokenResponse => ({
  accessToken: pair.accessToken,
  refreshToken: pair.refreshToken,
  tokenType: 'Bearer',
  expiresIn: pair.expiresIn,
});
