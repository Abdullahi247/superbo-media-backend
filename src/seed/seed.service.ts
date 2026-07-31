import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { User } from '../users/user.entity';
import { Venue } from '../venues/venue.entity';
import { UserRole } from '../common/enums';

@Injectable()
export class SeedService implements OnModuleInit {
  private readonly log = new Logger(SeedService.name);

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Venue) private readonly venues: Repository<Venue>,
  ) {}

  async onModuleInit() {
    // Backfill capacity for venues created before the column existed.
    await this.venues
      .createQueryBuilder()
      .update(Venue)
      .set({ capacity: 100 })
      .where('capacity IS NULL OR capacity = 0')
      .execute()
      .catch(() => undefined);

    const count = await this.venues.count();
    if (count > 0) return;

    this.log.log('Seeding demo accounts and venues…');

    const hash = await bcrypt.hash('password123', 10);

    const manager = await this.users.save(
      this.users.create({
        email: 'manager@Superbo.local',
        passwordHash: hash,
        name: 'Alex Rivera',
        role: UserRole.VENUE_MANAGER,
      }),
    );

    const manager2 = await this.users.save(
      this.users.create({
        email: 'manager2@Superbo.local',
        passwordHash: hash,
        name: 'Sam Okonkwo',
        role: UserRole.VENUE_MANAGER,
      }),
    );

    await this.users.save(
      this.users.create({
        email: 'customer@Superbo.local',
        passwordHash: hash,
        name: 'Jordan Lee',
        role: UserRole.CUSTOMER,
      }),
    );

    await this.venues.save([
      this.venues.create({
        name: 'The Velvet Room',
        location: 'Shoreditch',
        capacity: 180,
        managerId: manager.id,
      }),
      this.venues.create({
        name: 'Basement 47',
        location: 'Dalston',
        capacity: 120,
        managerId: manager.id,
      }),
      this.venues.create({
        name: 'Harbour Lights',
        location: 'Canary Wharf',
        capacity: 250,
        managerId: manager2.id,
      }),
    ]);

    this.log.log(
      'Seed ready — customer@Superbo.local / manager@Superbo.local (password123)',
    );
  }
}
