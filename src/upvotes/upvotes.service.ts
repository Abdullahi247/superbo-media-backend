import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Upvote } from './upvote.entity';
import { EventSuggestion } from '../events/event.entity';
import { AuthUser } from '../common/decorators';
import { EventStatus, UserRole } from '../common/enums';
import { assertRole } from '../common/assert-role';

@Injectable()
export class UpvotesService {
  constructor(
    @InjectRepository(Upvote) private readonly upvotes: Repository<Upvote>,
    @InjectRepository(EventSuggestion)
    private readonly events: Repository<EventSuggestion>,
  ) {}

  async upvote(eventId: string, user: AuthUser) {
    assertRole(user, UserRole.CUSTOMER);

    const event = await this.events.findOne({ where: { id: eventId } });
    if (!event) {
      throw new NotFoundException('Event not found');
    }

    if (event.status === EventStatus.REJECTED) {
      throw new BadRequestException(
        'You can not upvote an already rejected venue',
      );
    }

    if (event.status === EventStatus.APPROVED) {
      throw new BadRequestException(
        'You can not upvote an already approved venue',
      );
    }

    const existing = await this.upvotes.findOne({
      where: { eventId, userId: user.id },
    });
    if (existing) {
      throw new ConflictException('You have already upvoted this event');
    }

    await this.upvotes.save(this.upvotes.create({ eventId, userId: user.id }));

    const upvoteCount = await this.upvotes.count({ where: { eventId } });
    return { eventId, upvoteCount, hasVoted: true };
  }

  async remove(eventId: string, user: AuthUser) {
    assertRole(user, UserRole.CUSTOMER);

    const event = await this.events.findOne({ where: { id: eventId } });
    if (!event) {
      throw new NotFoundException('Event not found');
    }

    if (event.status === EventStatus.REJECTED) {
      throw new BadRequestException(
        'You can not upvote an already rejected venue',
      );
    }

    if (event.status === EventStatus.APPROVED) {
      throw new BadRequestException(
        'You can not upvote an already approved venue',
      );
    }

    const existing = await this.upvotes.findOne({
      where: { eventId, userId: user.id },
    });
    if (!existing) {
      throw new NotFoundException('No upvote to remove');
    }

    await this.upvotes.remove(existing);
    const upvoteCount = await this.upvotes.count({ where: { eventId } });
    return { eventId, upvoteCount, hasVoted: false };
  }
}
