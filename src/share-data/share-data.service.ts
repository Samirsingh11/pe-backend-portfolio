import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { CreateShareDatumDto } from './dto/create-share-datum.dto';
import { UpdateShareDatumDto } from './dto/update-share-datum.dto';
import { ContactBookService } from '../contact_book/contact_book.service';

@Injectable()
export class ShareDataService {
  constructor(
    @Inject(forwardRef(() => ContactBookService))
    private readonly contactBookService: ContactBookService,
  ) {}

  async create(self_user_id: number, createShareDatumDto: CreateShareDatumDto) {
    const { page_id, raw, resource_id, status, timestamp } =
      createShareDatumDto;

    // as of now only processing invites
    const isInvite =
      page_id.includes('InviteScreen') || page_id.includes('AddFriendScreen');
    if (isInvite && status == 'ShareResultStatus.success') {
      await this.contactBookService.invite(self_user_id, resource_id);
    }
  }
}
