export enum RelationsStatusEnum {
  sent = 'sent',
  pending = 'pending',
  approved = 'approved',
  has_blocked = 'has_blocked',
  got_blocked = 'got_blocked',
  was_hidden = 'was_hidden',
  hid = 'hid',
}

export enum RelationActionTypeEnum {
  sent_req = 'sent_req',
  unsend_req = 'unsend_req',
  unfriend_req = 'unfriend_req',
  approve = 'approve',
  block = 'block',
  unblock = 'unblock',
  hide = 'hide',
  unhide = 'unhide',
}
