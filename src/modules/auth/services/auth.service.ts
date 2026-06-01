import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../../users/services/users.service';
import { RedisService } from '../../../infrastructure/redis/redis.service';
import { UserEntity } from '../../users/entities/user.entity';
import { TokenPayload } from '../interfaces/token-payload.interface';
import { RegisterDto } from '../dto/register.dto';
import { LoginDto } from '../dto/login.dto';
import { RabbitMQService } from '../../../infrastructure/messaging/rabbitmq.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
    private readonly rabbitmqService: RabbitMQService,
  ) {}

  async register(dto: RegisterDto): Promise<UserEntity> {
    const existingUser = await this.usersService.findByEmail(dto.email);
    if (existingUser) {
      throw new ConflictException(`Email ${dto.email} is already registered`);
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(dto.password, salt);

    const user = await this.usersService.create(dto.email, passwordHash, dto.role);
    
    // Publish USER_CREATED event to microservice queue
    await this.rabbitmqService.publish('user.created', {
      id: user.id,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    });

    delete user.password;
    return user;
  }

  async login(dto: LoginDto): Promise<{ accessToken: string; refreshToken: string; user: UserEntity }> {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user || !user.password) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const tokens = await this.generateTokenPair(user);
    await this.cacheRefreshToken(user.id, tokens.refreshToken);

    delete user.password;
    return {
      ...tokens,
      user,
    };
  }

  async refresh(userId: string, incomingRefreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
    const user = await this.usersService.findById(userId);
    
    const redisKey = `refresh_token:${user.id}`;
    const cachedToken = await this.redisService.get(redisKey);

    if (!cachedToken || cachedToken !== incomingRefreshToken) {
      await this.redisService.del(redisKey);
      throw new UnauthorizedException('Session has expired or token is invalid');
    }

    const tokens = await this.generateTokenPair(user);
    await this.cacheRefreshToken(user.id, tokens.refreshToken);

    return tokens;
  }

  async logout(userId: string): Promise<void> {
    const redisKey = `refresh_token:${userId}`;
    await this.redisService.del(redisKey);
  }

  private async generateTokenPair(user: UserEntity): Promise<{ accessToken: string; refreshToken: string }> {
    const payload: TokenPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      secret: this.configService.get<string>('jwt.secret'),
      expiresIn: this.configService.get<string>('jwt.expiresIn') as any,
    });

    const refreshToken = await this.jwtService.signAsync(payload, {
      secret: this.configService.get<string>('jwt.refreshSecret'),
      expiresIn: this.configService.get<string>('jwt.refreshExpiresIn') as any,
    });

    return { accessToken, refreshToken };
  }

  private async cacheRefreshToken(userId: string, token: string): Promise<void> {
    const redisKey = `refresh_token:${userId}`;
    const expiration = this.configService.get<string>('jwt.refreshExpiresIn') || '7d';
    const ttlSeconds = this.parseExpirationToSeconds(expiration);

    await this.redisService.set(redisKey, token, ttlSeconds);
  }

  private parseExpirationToSeconds(exp: string): number {
    const match = exp.match(/^(\d+)([smhd])$/);
    if (!match) return 60 * 60 * 24 * 7;
    const val = parseInt(match[1], 10);
    const unit = match[2];
    switch (unit) {
      case 's': return val;
      case 'm': return val * 60;
      case 'h': return val * 60 * 60;
      case 'd': return val * 60 * 60 * 24;
      default: return val;
    }
  }
}
