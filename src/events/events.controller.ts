import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { EventsService } from './events.service';
import { CreateEventDto } from './dto/create-event.dto';
import { DecideEventDto } from './dto/decide-event.dto';
import { JwtAuthGuard, OptionalJwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../common/roles.decorator';
import { AuthUser, CurrentUser } from '../common/decorators';
import { EventStatus, UserRole } from '../common/enums';

@Controller('events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Get('stats')
  stats() {
    return this.events.stats();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.VENUE_MANAGER)
  @Get('queue')
  queue(
    @CurrentUser() user: AuthUser,
    @Query('status') status?: string,
  ) {
    const parsed =
      status === EventStatus.REJECTED
        ? EventStatus.REJECTED
        : EventStatus.PENDING;
    return this.events.queue(user, parsed);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get()
  findAll(
    @Query('status') status: string | undefined,
    @Query('venueId') venueId: string | undefined,
    @CurrentUser() user: AuthUser | null,
  ) {
    const parsed =
      status && Object.values(EventStatus).includes(status as EventStatus)
        ? (status as EventStatus)
        : undefined;

    return this.events.findAll({ status: parsed, venueId }, user);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser | null,
  ) {
    return this.events.findOne(id, user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CUSTOMER)
  @Post()
  create(@Body() dto: CreateEventDto, @CurrentUser() user: AuthUser) {
    return this.events.create(dto, user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.VENUE_MANAGER)
  @Patch(':id/decision')
  decide(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecideEventDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.events.decide(id, dto.status, user);
  }
}
