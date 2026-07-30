import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Upvote } from './upvote.entity';
import { EventSuggestion } from '../events/event.entity';
import { UpvotesController } from './upvotes.controller';
import { UpvotesService } from './upvotes.service';

@Module({
  imports: [TypeOrmModule.forFeature([Upvote, EventSuggestion])],
  controllers: [UpvotesController],
  providers: [UpvotesService],
})
export class UpvotesModule {}
