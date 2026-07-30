import {
  IsDateString,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateEventDto {
  @IsString()
  @MinLength(3, { message: 'Title must be at least 3 characters' })
  @MaxLength(120)
  title: string;

  @IsString()
  @MinLength(10, { message: 'Description must be at least 10 characters' })
  @MaxLength(2000)
  description: string;

  @IsDateString({}, { message: 'proposedAt must be a valid ISO date' })
  proposedAt: string;

  @IsUUID('4', { message: 'venueId must be a valid UUID' })
  venueId: string;
}
