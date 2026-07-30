import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../users/user.entity';
import { EventSuggestion } from '../events/event.entity';

@Entity('venues')
export class Venue {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text', nullable: true })
  location: string | null;

  @Column()
  managerId: string;

  @ManyToOne(() => User, (user) => user.managedVenues, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'managerId' })
  manager: User;

  @OneToMany(() => EventSuggestion, (event) => event.venue)
  events: EventSuggestion[];

  @CreateDateColumn()
  createdAt: Date;
}
