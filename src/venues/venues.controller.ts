import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { VenuesService } from './venues.service';
import { CreateVenueDto } from './dto/create-venue.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../common/roles.decorator';
import { AuthUser, CurrentUser } from '../common/decorators';
import { UserRole } from '../common/enums';

@Controller('venues')
export class VenuesController {
  constructor(private readonly venues: VenuesService) {}

  @Get()
  findAll() {
    return this.venues.findAll();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.VENUE_MANAGER)
  @Get('mine')
  findMine(@CurrentUser() user: AuthUser) {
    return this.venues.findMine(user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.VENUE_MANAGER)
  @Post()
  create(@Body() dto: CreateVenueDto, @CurrentUser() user: AuthUser) {
    return this.venues.create(dto, user);
  }
}
