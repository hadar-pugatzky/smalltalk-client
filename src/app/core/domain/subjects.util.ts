import { ChatroomDto } from '../types/api.types';
import { DateRange, Person, Subject } from '../types/chat.types';
import { localIso, localTime } from './day-label.util';

/**
 * The members of the rooms as rows of the users column, newest activity first. A room says only when its last message
 * was, so activity after the range's end counts as its last day.
 */
export function toSubjects(
  rooms: ChatroomDto[],
  people: Record<string, Person>,
  range: DateRange,
  applicationOrder: string[],
): Subject[] {
  const roomsByMember = rooms.reduce<Map<string, ChatroomDto[]>>((members, room) => {
    room.all_users.forEach((userId) => members.set(userId, [...(members.get(userId) ?? []), room]));
    return members;
  }, new Map());
  return [...roomsByMember]
    .flatMap(([userId, memberRooms]) => {
      const person = people[userId];
      if (!person) {
        return [];
      }
      const latest = Math.max(0, ...memberRooms.map((room) => Date.parse(room.latest_message_datetime ?? '') || 0));
      const latestIso = latest ? localIso(latest) : '';
      const isAfterRange = !!range.to && latestIso > range.to;
      const subject: Subject = {
        ...person,
        subject: true,
        chatIds: memberRooms.map((room) => room.id),
        nChats: memberRooms.length,
        /* in app order: the first one picks the user's group when several apps are shown */
        appIds: [...new Set(memberRooms.map((room) => room.application))].sort(
          (first, second) => applicationOrder.indexOf(first) - applicationOrder.indexOf(second),
        ),
        unread: 0,
        lastIso: isAfterRange ? range.to! : latestIso,
        lastTime: latest ? localTime(latest) : '',
      };
      return [{ subject, latest }];
    })
    .sort((first, second) => second.latest - first.latest)
    .map(({ subject }) => subject);
}
