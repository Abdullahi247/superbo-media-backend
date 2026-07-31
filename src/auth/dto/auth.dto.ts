import {
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { Type } from 'class-transformer';
import { UserRole } from '../../common/enums';

export class SignupDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6, { message: 'Password must be at least 6 characters' })
  password: string;

  @IsString()
  @MinLength(2, { message: 'Name must be at least 2 characters' })
  name: string;

  @IsEnum(UserRole)
  role: UserRole;

  /** Required when signing up as a venue manager. */
  @ValidateIf((o: SignupDto) => o.role === UserRole.VENUE_MANAGER)
  @IsString()
  @MinLength(2, { message: 'Venue name is required for managers' })
  venueName?: string;

  @ValidateIf((o: SignupDto) => o.role === UserRole.VENUE_MANAGER)
  @IsOptional()
  @IsString()
  venueLocation?: string;

  @ValidateIf((o: SignupDto) => o.role === UserRole.VENUE_MANAGER)
  @Type(() => Number)
  @IsInt({ message: 'Venue capacity must be a whole number' })
  @Min(1, { message: 'Venue capacity must be at least 1' })
  venueCapacity: number;
}

export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(1)
  password: string;
}
