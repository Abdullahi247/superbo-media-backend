import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { EventStatus } from '../common/enums';
import { User } from '../users/user.entity';
import { Venue } from '../venues/venue.entity';
import { Upvote } from '../upvotes/upvote.entity';

@Entity('events')
export class EventSuggestion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  title: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'datetime' })
  proposedAt: Date;

  @Column({ type: 'text', default: EventStatus.PENDING })
  status: EventStatus;

  @Column()
  authorId: string;

  @ManyToOne(() => User, (user) => user.suggestions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'authorId' })
  author: User;

  @Column()
  venueId: string;

  @ManyToOne(() => Venue, (venue) => venue.events, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'venueId' })
  venue: Venue;

  @OneToMany(() => Upvote, (upvote) => upvote.event)
  upvotes: Upvote[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
