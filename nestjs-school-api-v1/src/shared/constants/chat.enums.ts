export enum ChatType {
  Individual = 'Individual',
  Group = 'Group',
  Broadcast = 'Broadcast',
  Channel = 'Channel',
}

export enum MessageType {
  Text = 'Text',
  Image = 'Image',
  Video = 'Video',
  Audio = 'Audio',
  File = 'File',
  Location = 'Location',
  Contact = 'Contact',
  System = 'System',
}

export enum MessageStatus {
  Sent = 'Sent',
  Delivered = 'Delivered',
  Read = 'Read',
  Deleted = 'Deleted',
}

export enum MemberRole {
  Owner = 'Owner',
  Admin = 'Admin',
  Moderator = 'Moderator',
  Member = 'Member',
}

export enum MemberStatus {
  Active = 'Active',
  Muted = 'Muted',
  Banned = 'Banned',
  Left = 'Left',
}
