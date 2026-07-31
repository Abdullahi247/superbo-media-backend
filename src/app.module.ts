import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';
import { AuthModule } from './auth/auth.module';
import { EventsModule } from './events/events.module';
import { UpvotesModule } from './upvotes/upvotes.module';
import { VenuesModule } from './venues/venues.module';
import { SeedModule } from './seed/seed.module';
import { User } from './users/user.entity';
import { Venue } from './venues/venue.entity';
import { EventSuggestion } from './events/event.entity';
import { Upvote } from './upvotes/upvote.entity';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot({
      type: 'sqlite',
      database:
        process.env.DATABASE_PATH ||
        join(__dirname, '..', 'data', 'Superbo.sqlite'),
      entities: [User, Venue, EventSuggestion, Upvote],
      synchronize: true,
    }),
    AuthModule,
    EventsModule,
    UpvotesModule,
    VenuesModule,
    SeedModule,
  ],
})
export class AppModule {}
