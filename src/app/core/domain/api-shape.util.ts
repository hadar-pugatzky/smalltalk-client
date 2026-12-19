import {
  BYTES_PER_UNIT,
  EXTENSION_KINDS,
  FILE_SIZE_UNITS,
  FILE_STATES,
  OWN_MESSAGE_PREFIX,
  UNKNOWN_EXTENSION_KIND,
} from '../consts/api-shape.consts';
import { AttachmentDto, ChatroomDto, MessageDto, UserDto } from '../types/api.types';
import { AppSource, Attachment, ChatDay, ChatSummary, GalleryItem, Message, Person } from '../types/chat.types';
import { avatarColor, avatarLetter } from './avatar.util';
import { chatTimeLabel, localIso, localTime, relativeDay } from './day-label.util';
import { describe } from './message-description.util';

/* The server's documents (api.types.ts) as the shapes the views render (chat.types.ts). */

/** `name (handle)`, isolated so a Hebrew name and a Latin handle keep their order. */
const nameWithHandle = (name: string, handle: string): string => `⁨${name}⁩ (⁦${handle}⁩)`;

function buildPerson(id: string, name: string, handle: string): Person {
  return {
    id,
    name: nameWithHandle(name, handle),
    baseName: name,
    original_id: handle,
    letter: avatarLetter(name),
    color: avatarColor(id),
  };
}

export const toPerson = (user: UserDto): Person =>
  buildPerson(user.id, user.display_name, user.username || user.original_id);

/** A sender as their message names them: for people who are not in the users list. */
export const toSender = ({ from }: MessageDto): Person =>
  buildPerson(from.user_id, from.display_name, from.original_id);

/** `2.4 MB`: the largest unit that gives at least 1, with one decimal when it is not whole. */
function fileSizeLabel(bytes: number): string {
  const exponent = bytes > 0 ? Math.floor(Math.log(bytes) / Math.log(BYTES_PER_UNIT)) : 0;
  const unitIndex = Math.min(Math.max(exponent, 0), FILE_SIZE_UNITS.length - 1);
  return `${Number((bytes / BYTES_PER_UNIT ** unitIndex).toFixed(1))} ${FILE_SIZE_UNITS[unitIndex]}`;
}

function toAttachment(attachment: AttachmentDto): Attachment {
  const { duration, pages, voice } = attachment.metadata ?? {};
  return {
    kind: EXTENSION_KINDS[attachment.file_extension.replace(/^\./, '').toLowerCase()] ?? UNKNOWN_EXTENSION_KIND,
    name: attachment.filename,
    size: fileSizeLabel(attachment.size),
    state: FILE_STATES[attachment.tziuah_status],
    ...(typeof duration === 'string' ? { dur: duration } : {}),
    ...(typeof pages === 'number' ? { pages } : {}),
    ...(voice === true ? { voice: true } : {}),
  };
}

/** The views show one file per message: its first. `ownerId`'s own messages are "out". */
export function toMessage(message: MessageDto, ownerId: string | null): Message {
  const parent = message.parent_message;
  const [attachment] = message.attachments;
  const parentFile = parent?.attachments[0] && toAttachment(parent.attachments[0]);
  return {
    id: message.id,
    reactions: [],
    sender: message.from.user_id,
    dir: message.from.user_id === ownerId ? 'out' : 'in',
    t: localTime(Date.parse(message.sent_datetime)),
    text: message.content,
    ...(message.is_deleted ? { deleted: true } : {}),
    ...(message.is_edited ? { edited: true } : {}),
    ...(parent
      ? {
          reply: {
            msgId: parent.id,
            sender: parent.from.user_id,
            text: parent.content,
            ...(parentFile ? { kind: parentFile.kind, name: parentFile.name } : {}),
          },
        }
      : {}),
    ...(attachment ? { attach: toAttachment(attachment) } : {}),
  };
}

/** Messages (oldest first) grouped into local days. */
export function toDays(messages: MessageDto[], ownerId: string | null): ChatDay[] {
  const todayIso = localIso(Date.now());
  const messagesByDay = messages.reduce<Map<string, Message[]>>((days, message) => {
    const iso = localIso(Date.parse(message.sent_datetime));
    return days.set(iso, [...(days.get(iso) ?? []), toMessage(message, ownerId)]);
  }, new Map());
  return [...messagesByDay].map(([iso, msgs]) => ({ date: relativeDay(iso, todayIso), iso, msgs }));
}

/** A chat as the list shows it. `last` is its last message, `undefined` until it is loaded. */
export function toChatSummary(
  room: ChatroomDto,
  app: AppSource,
  userId: string | undefined,
  last: MessageDto | undefined,
): Omit<ChatSummary, 'preview' | 'lastSender'> & Partial<Pick<ChatSummary, 'preview' | 'lastSender'>> {
  const owner = userId && room.all_users.includes(userId) ? userId : null;
  return {
    id: room.id,
    appId: room.application,
    app,
    type: room.is_group ? 'group' : 'dm',
    title: room.display_name,
    color: avatarColor(room.id),
    letter: avatarLetter(room.display_name),
    participants: room.all_users,
    online: [],
    admins: [],
    left: [],
    time: room.latest_message_datetime ? chatTimeLabel(Date.parse(room.latest_message_datetime)) : '',
    unread: 0,
    owner,
    ...(last ? { preview: previewOf(room, last, owner), lastSender: toSender(last) } : {}),
  };
}

/** `דנה: …` in groups, `את/ה: …` for the picked user's own last message in a private chat. */
function previewOf(room: ChatroomDto, last: MessageDto, owner: string | null): string {
  const ownPrefix = owner && last.from.user_id === owner ? OWN_MESSAGE_PREFIX : '';
  const prefix = room.is_group ? `${last.from.display_name.split(' ')[0]}: ` : ownPrefix;
  return prefix + describe(toMessage(last, owner));
}

export function toGalleryItem(attachment: AttachmentDto): GalleryItem {
  return {
    id: attachment._id,
    msgId: attachment.msg?.id,
    sender: attachment.msg?.from.user_id ?? '',
    time: attachment.msg ? localTime(Date.parse(attachment.msg.sent_datetime)) : '',
    ...toAttachment(attachment),
  };
}
