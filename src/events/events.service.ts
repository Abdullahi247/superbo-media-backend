import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventSuggestion } from './event.entity';
import { Venue } from '../venues/venue.entity';
import { Upvote } from '../upvotes/upvote.entity';
import { CreateEventDto } from './dto/create-event.dto';
import { EventStatus, UserRole } from '../common/enums';
import { AuthUser } from '../common/decorators';
import { assertRole } from '../common/assert-role';

export interface EventFilters {
  status?: EventStatus;
  venueId?: string;
}

@Injectable()
export class EventsService {
  constructor(
    @InjectRepository(EventSuggestion)
    private readonly events: Repository<EventSuggestion>,
    @InjectRepository(Venue) private readonly venues: Repository<Venue>,
    @InjectRepository(Upvote) private readonly upvotes: Repository<Upvote>,
  ) {}

  /**
   * Creating a suggestion places it in the venue manager's approval queue
   * immediately (status = PENDING). No separate "submit" step.
   */
  async create(dto: CreateEventDto, user: AuthUser) {
    assertRole(user, UserRole.CUSTOMER);

    const venue = await this.venues.findOne({ where: { id: dto.venueId } });
    if (!venue) {
      throw new NotFoundException('Venue not found');
    }

    const proposedAt = new Date(dto.proposedAt);
    if (Number.isNaN(proposedAt.getTime())) {
      throw new BadRequestException('Invalid proposed date');
    }
    if (proposedAt.getTime() < Date.now() - 60_000) {
      throw new BadRequestException('Proposed date must be in the future');
    }

    const event = this.events.create({
      title: dto.title.trim(),
      description: dto.description.trim(),
      proposedAt,
      venueId: venue.id,
      authorId: user.id,
      status: EventStatus.PENDING,
    });

    const saved = await this.events.save(event);
    return this.findOne(saved.id, user);
  }

  async findAll(filters: EventFilters, user: AuthUser | null) {
    const qb = this.events
      .createQueryBuilder('event')
      .leftJoinAndSelect('event.author', 'author')
      .leftJoinAndSelect('event.venue', 'venue')
      .leftJoin('event.upvotes', 'upvote')
      .addSelect('COUNT(upvote.id)', 'upvoteCount')
      .groupBy('event.id')
      .addGroupBy('author.id')
      .addGroupBy('venue.id')
      .orderBy('upvoteCount', 'DESC')
      .addOrderBy('event.createdAt', 'DESC');

    if (filters.status) {
      qb.andWhere('event.status = :status', { status: filters.status });
    }
    if (filters.venueId) {
      qb.andWhere('event.venueId = :venueId', { venueId: filters.venueId });
    }

    const { entities, raw } = await qb.getRawAndEntities();

    const votedIds = user
      ? new Set(
          (
            await this.upvotes.find({
              where: { userId: user.id },
              select: ['eventId'],
            })
          ).map((u) => u.eventId),
        )
      : new Set<string>();

    return entities.map((event, i) =>
      this.serialize(event, Number(raw[i].upvoteCount ?? 0), votedIds.has(event.id)),
    );
  }

  async stats() {
    const [suggestions, inQueue, approved, upvoteTotal] = await Promise.all([
      this.events.count(),
      this.events.count({ where: { status: EventStatus.PENDING } }),
      this.events.count({ where: { status: EventStatus.APPROVED } }),
      this.upvotes.count(),
    ]);

    return { suggestions, inQueue, approved, upvotes: upvoteTotal };
  }

  async queue(
    manager: AuthUser,
    status: EventStatus.PENDING | EventStatus.REJECTED = EventStatus.PENDING,
  ) {
    assertRole(manager, UserRole.VENUE_MANAGER);

    const venues = await this.venues.find({ where: { managerId: manager.id } });
    if (venues.length === 0) {
      return {
        venues: [],
        items: [],
        counts: { pending: 0, rejected: 0 },
      };
    }

    const venueIds = venues.map((v) => v.id);

    const pendingCount = await this.events
      .createQueryBuilder('event')
      .where('event.venueId IN (:...venueIds)', { venueIds })
      .andWhere('event.status = :status', { status: EventStatus.PENDING })
      .getCount();
    const rejectedCount = await this.events
      .createQueryBuilder('event')
      .where('event.venueId IN (:...venueIds)', { venueIds })
      .andWhere('event.status = :status', { status: EventStatus.REJECTED })
      .getCount();

    const qb = this.events
      .createQueryBuilder('event')
      .leftJoinAndSelect('event.author', 'author')
      .leftJoinAndSelect('event.venue', 'venue')
      .leftJoin('event.upvotes', 'upvote')
      .addSelect('COUNT(upvote.id)', 'upvoteCount')
      .where('event.venueId IN (:...venueIds)', { venueIds })
      .andWhere('event.status = :status', { status })
      .groupBy('event.id')
      .addGroupBy('author.id')
      .addGroupBy('venue.id')
      .orderBy('upvoteCount', 'DESC')
      .addOrderBy(
        'event.createdAt',
        status === EventStatus.PENDING ? 'ASC' : 'DESC',
      );

    const { entities, raw } = await qb.getRawAndEntities();

    return {
      venues: venues.map((v) => ({
        id: v.id,
        name: v.name,
        location: v.location,
        capacity: v.capacity,
      })),
      items: entities.map((event, i) =>
        this.serialize(event, Number(raw[i].upvoteCount ?? 0), false),
      ),
      counts: { pending: pendingCount, rejected: rejectedCount },
    };
  }

  async decide(
    eventId: string,
    status: EventStatus.APPROVED | EventStatus.REJECTED,
    manager: AuthUser,
  ) {
    assertRole(manager, UserRole.VENUE_MANAGER);

    const event = await this.events.findOne({
      where: { id: eventId },
      relations: ['venue', 'author'],
    });
    if (!event) {
      throw new NotFoundException('Event not found');
    }

    if (event.venue.managerId !== manager.id) {
      throw new ForbiddenException(
        'You can only act on events for your own venues',
      );
    }

    if (event.status !== EventStatus.PENDING) {
      throw new BadRequestException(
        `Event is already ${event.status.toLowerCase()} and cannot be changed`,
      );
    }

    event.status = status;
    await this.events.save(event);

    const count = await this.upvotes.count({ where: { eventId: event.id } });
    return this.serialize(event, count, false);
  }

  async findOne(id: string, user: AuthUser | null) {
    const event = await this.events.findOne({
      where: { id },
      relations: ['author', 'venue'],
    });
    if (!event) {
      throw new NotFoundException('Event not found');
    }

    const count = await this.upvotes.count({ where: { eventId: id } });
    const hasVoted = user
      ? !!(await this.upvotes.findOne({
          where: { eventId: id, userId: user.id },
        }))
      : false;

    return this.serialize(event, count, hasVoted);
  }

  private serialize(
    event: EventSuggestion,
    upvoteCount: number,
    hasVoted: boolean,
  ) {
    return {
      id: event.id,
      title: event.title,
      description: event.description,
      proposedAt: event.proposedAt,
      status: event.status,
      upvoteCount,
      hasVoted,
      createdAt: event.createdAt,
      author: event.author
        ? { id: event.author.id, name: event.author.name }
        : undefined,
      venue: event.venue
        ? {
            id: event.venue.id,
            name: event.venue.name,
            location: event.venue.location,
            capacity: event.venue.capacity,
          }
        : undefined,
    };
  }
}
