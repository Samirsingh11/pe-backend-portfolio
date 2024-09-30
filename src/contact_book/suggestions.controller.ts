import { Body, Controller, Get, Post, Request } from '@nestjs/common';
import { ContactBookService } from './contact_book.service';
import { jwtResponseInterface } from '../auth/interfaces/jwt_response_interface';
import { JwtProcessed } from '../auth/decorators/jwt_response_decorator/jwt_response_decorator';
import {
  AddFriendDto,
  FriendsSuggestionsListDto,
  GetInviteDto,
  InviteUserDto,
  ProductSuggestions,
  ProfileSuggestionsDto,
  SuggestionsPaginationDto,
} from './dto/create-contact_book.dto';

@Controller('suggestions')
export class suggestionsController {
  constructor(private readonly contactBookService: ContactBookService) {}

  @Post('add_friends')
  suggestions(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Request() req,
    @Body() addFriendDto: AddFriendDto,
  ) {
    return this.contactBookService.inAppSuggestions(
      jwtDecoded.user_id,
      undefined,
      undefined,
      req,
      undefined,
      undefined,
      true,
      addFriendDto.from_yap_screen,
    );
  }

  @Post('add_friends/pagination')
  suggestionsPagination(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() suggestionsPaginationDto: SuggestionsPaginationDto,
    @Request() req,
  ) {
    return this.contactBookService.inAppSuggestionsPagination(
      jwtDecoded,
      suggestionsPaginationDto,
      req,
      true,
    );
  }

  @Post('profile')
  profileSuggestions(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() profileSuggestionsDto: ProfileSuggestionsDto,
  ) {
    return this.contactBookService.profileSuggestion(
      jwtDecoded.user_id,
      profileSuggestionsDto,
    );
  }

  @Post('invite')
  getInvites(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() getInviteDto: GetInviteDto,
  ) {
    return this.contactBookService.getInviteSuggestion(
      jwtDecoded.user_id,
      getInviteDto.pagination_key,
    );
  }

  // @Post('invite_num')
  // inviteNumber(
  //   @JwtProcessed() jwtDecoded: jwtResponseInterface,
  //   @Body() inviteUserDto: InviteUserDto,
  // ) {
  //   return this.contactBookService.invite(jwtDecoded.user_id, inviteUserDto.id);
  // }

  @Get('invite_screen_data')
  getInviteScreenData(@JwtProcessed() jwtDecoded: jwtResponseInterface) {
    return this.contactBookService.inviteScreenData(jwtDecoded.user_id);
  }

  @Get('hide_suggestions')
  async hideSuggestions(@JwtProcessed() jwtDecoded: jwtResponseInterface) {
    return this.contactBookService.hideProfileSuggestions(jwtDecoded.user_id);
  }

  @Post('product_suggestion')
  productSuggestions(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() productSuggestions: ProductSuggestions,
  ) {
    return this.contactBookService.getProductSuggestedUsers(
      jwtDecoded,
      productSuggestions.pagination_key,
      productSuggestions.type,
      productSuggestions.query,
    );
  }

  @Post('friends')
  async friendsList(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() friendsSuggestionsListDto: FriendsSuggestionsListDto,
  ) {
    return this.contactBookService.friendsList(
      jwtDecoded.user_id,
      friendsSuggestionsListDto,
    );
  }
}
