import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Venue } from './venue.entity';
import { CreateVenueDto } from './dto/create-venue.dto';
import { AuthUser } from '../common/decorators';
import { UserRole } from '../common/enums';
import { assertRole } from '../common/assert-role';

@Injectable()
export class VenuesService {
  constructor(
    @InjectRepository(Venue) private readonly venues: Repository<Venue>,
  ) {}

  async findAll() {
    const list = await this.venues.find({ order: { name: 'ASC' } });
    return list.map((v) => this.serialize(v));
  }

  async findMine(manager: AuthUser) {
    assertRole(manager, UserRole.VENUE_MANAGER);
    const list = await this.venues.find({
      where: { managerId: manager.id },
      order: { name: 'ASC' },
    });
    return list.map((v) => this.serialize(v));
  }

  async create(dto: CreateVenueDto, manager: AuthUser) {
    assertRole(manager, UserRole.VENUE_MANAGER);

    const venue = this.venues.create({
      name: dto.name.trim(),
      location: dto.location?.trim() || null,
      capacity: dto.capacity,
      managerId: manager.id,
    });
    const saved = await this.venues.save(venue);
    return this.serialize(saved);
  }

  private serialize(v: Venue) {
    return {
      id: v.id,
      name: v.name,
      location: v.location,
      capacity: v.capacity,
    };
  }
}
