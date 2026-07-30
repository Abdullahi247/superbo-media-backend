import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { UserRole } from '../common/enums';
import { Venue } from '../venues/venue.entity';
import { EventSuggestion } from '../events/event.entity';
import { Upvote } from '../upvotes/upvote.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text', unique: true })
  email: string;

  @Column({ type: 'text' })
  passwordHash: string;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text', default: UserRole.CUSTOMER })
  role: UserRole;

  @OneToMany(() => Venue, (venue) => venue.manager)
  managedVenues: Venue[];

  @OneToMany(() => EventSuggestion, (event) => event.author)
  suggestions: EventSuggestion[];

  @OneToMany(() => Upvote, (upvote) => upvote.user)
  upvotes: Upvote[];

  @CreateDateColumn()
  createdAt: Date;
}
