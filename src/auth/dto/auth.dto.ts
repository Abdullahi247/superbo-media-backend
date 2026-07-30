import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MinLength,
  ValidateIf,
} from 'class-validator';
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
}

export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(1)
  password: string;
}
