import { Body, Controller, Get, Post } from '@nestjs/common';
import { ContactBookService } from './contact_book.service';
import { jwtResponseInterface } from '../auth/interfaces/jwt_response_interface';
import { JwtProcessed } from '../auth/decorators/jwt_response_decorator/jwt_response_decorator';
import {
  ProfileSuggestionsDto,
  SuggestionsPaginationDto,
} from './dto/create-contact_book.dto';

@Controller('suggestions')
export class suggestionsController {
  constructor(private readonly contactBookService: ContactBookService) {}

  @Post('add_friends')
  suggestions(@JwtProcessed() jwtDecoded: jwtResponseInterface) {
    return this.contactBookService.inAppSuggestions(jwtDecoded);
  }

  @Post('add_friends/pagination')
  suggestionsPagination(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() suggestionsPaginationDto: SuggestionsPaginationDto,
  ) {
    return this.contactBookService.inAppSuggestionsPagination(
      jwtDecoded,
      suggestionsPaginationDto,
    );
  }

  @Post('profile')
  profileSuggestions(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() profileSuggestionsDto: ProfileSuggestionsDto,
  ) {
    return this.contactBookService.profileSuggestion(
      jwtDecoded,
      profileSuggestionsDto,
    );
  }
}
