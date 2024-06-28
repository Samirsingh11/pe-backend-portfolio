import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
} from '@nestjs/common';
import { VerificaitonService } from './verificaiton.service';
import { CreateVerificaitonDto } from './dto/create-verificaiton.dto';
import { UpdateVerificaitonDto } from './dto/update-verificaiton.dto';

@Controller('')
export class VerificaitonController {
  constructor(private readonly verificaitonService: VerificaitonService) {}
}
