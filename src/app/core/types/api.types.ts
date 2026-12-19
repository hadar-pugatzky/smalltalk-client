/* Documents as smalltalk-server returns them (its docs/inner-api-reference.md). Only the fields the client reads. */

export type ChatroomDto = {
  id: string;
  original_id: string;
  display_name: string;
  is_group: boolean;
  latest_message_datetime: string | null;
  application: string;
  all_users: string[];
};

export type UserDto = {
  id: string;
  display_name: string;
  /** handle on the source platform */
  username: string;
  original_id: string;
  application: string;
};

export type AttachmentDto = {
  _id: string;
  file_extension: string;
  filename: string;
  /** bytes */
  size: number;
  metadata: { duration?: unknown; pages?: unknown; voice?: unknown };
  tziuah_status: 'download' | 'request' | 'disable' | 'none';
  /** in lists only; absent when the message is gone */
  msg?: MessageDto;
};

export type MessageDto = {
  id: string;
  from: { display_name: string; original_id: string; user_id: string };
  to: { chat_room_id: string };
  application: string;
  content: string;
  is_deleted: boolean;
  is_edited: boolean;
  sent_datetime: string;
  parent_message: MessageDto | null;
  attachments: AttachmentDto[];
};
