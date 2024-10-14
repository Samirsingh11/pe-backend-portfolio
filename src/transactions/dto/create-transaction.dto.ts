import { IsNotEmpty, IsNumber, IsOptional, IsBoolean } from 'class-validator';

export class CreateTransactionDto {
  @IsNumber()
  @IsNotEmpty()
  transaction_plan_id: number;

  @IsNumber()
  @IsNotEmpty()
  amount: number;

  @IsNumber()
  @IsOptional()
  target_user_id: number;

  @IsNumber()
  @IsOptional()
  question_id: number;

  @IsNumber()
  @IsOptional()
  activity_id: number;

  @IsBoolean()
  @IsOptional()
  selected_contact: boolean;

  @IsOptional()
  @IsBoolean()
  from_question_screen: boolean;
}

export class VerifyPaymentDto {
  @IsNumber()
  @IsNotEmpty()
  id: number;
}
