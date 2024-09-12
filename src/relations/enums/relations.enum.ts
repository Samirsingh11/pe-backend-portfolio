export enum RelationsStatusEnum {
  sent = 'sent',
  pending = 'pending',
  approved = 'approved',
  has_blocked = 'has_blocked',
  got_blocked = 'got_blocked',
  was_hidden = 'was_hidden',
  hid = 'hid',
}

export const getInverseStatus = (status: RelationsStatusEnum) => {
  switch (status) {
    case RelationsStatusEnum.sent:
      return RelationsStatusEnum.pending;
    case RelationsStatusEnum.pending:
      return RelationsStatusEnum.sent;
    case RelationsStatusEnum.approved:
      return RelationsStatusEnum.approved;
    case RelationsStatusEnum.has_blocked:
      return RelationsStatusEnum.got_blocked;
    case RelationsStatusEnum.got_blocked:
      return RelationsStatusEnum.has_blocked;
    case RelationsStatusEnum.was_hidden:
      return RelationsStatusEnum.hid;
    case RelationsStatusEnum.hid:
      return RelationsStatusEnum.was_hidden;
  }
};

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
