import { IsIn } from 'class-validator';
import { EventStatus } from '../../common/enums';

export class DecideEventDto {
  @IsIn([EventStatus.APPROVED, EventStatus.REJECTED], {
    message: 'Decision must be APPROVED or REJECTED',
  })
  status: EventStatus.APPROVED | EventStatus.REJECTED;
}
