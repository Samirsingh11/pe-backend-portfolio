export enum TransactionTypeEnum {
  oneTime = 'oneTime',
  subscription = 'subscription',
}

export enum ProductTypeEnum {
  microTransaction = 'micro_transaction',
  planTransaction = 'plan_transaction',
  coinTransaction = 'coin_transaction',
}

export enum TransactionStatusEnum {
  CREATED = 'CREATED',
  SAVED = 'SAVED',
  APPROVED = 'APPROVED',
  VOIDED = 'VOIDED',
  COMPLETED = 'COMPLETED',
  PAYER_ACTION_REQUIRED = 'PAYER_ACTION_REQUIRED',
}
