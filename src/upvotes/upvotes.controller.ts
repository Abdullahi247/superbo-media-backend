import {
  Controller,
  Delete,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { UpvotesService } from './upvotes.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../common/roles.decorator';
import { AuthUser, CurrentUser } from '../common/decorators';
import { UserRole } from '../common/enums';

@Controller('events/:eventId/upvote')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.CUSTOMER)
export class UpvotesController {
  constructor(private readonly upvotes: UpvotesService) {}

  @Post()
  upvote(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.upvotes.upvote(eventId, user);
  }

  @Delete()
  remove(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.upvotes.remove(eventId, user);
  }
}
