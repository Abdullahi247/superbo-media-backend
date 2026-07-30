import { Controller, Get } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Venue } from './venue.entity';

@Controller('venues')
export class VenuesController {
  constructor(
    @InjectRepository(Venue) private readonly venues: Repository<Venue>,
  ) {}

  @Get()
  async findAll() {
    const list = await this.venues.find({ order: { name: 'ASC' } });
    return list.map((v) => ({
      id: v.id,
      name: v.name,
      location: v.location,
    }));
  }
}
