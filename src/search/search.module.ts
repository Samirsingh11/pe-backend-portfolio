import { Module, OnModuleInit, forwardRef } from '@nestjs/common';
import { SearchService } from './search.service';
import { SearchController } from './search.controller';
import { CacheHelperModule } from '../cache_helper/cache_helper.module';
import { RelationsStatusEnum } from '../relations/enums/relations.enum';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../user/entities/user.entity';
import { InstitutionTypeEnum } from '../institution/enums/institution_type.enum';
import * as csvtojson from 'csvtojson';
import { UserModule } from '../user/user.module';
import { ActivityModule } from '../activity/activity.module';

@Module({
  imports: [
    forwardRef(() => CacheHelperModule),
    forwardRef(() => UserModule),
    forwardRef(() => ActivityModule),
    TypeOrmModule.forFeature([User]),
  ],
  controllers: [SearchController],
  providers: [SearchService],
  exports: [SearchService],
})
export class SearchModule implements OnModuleInit {
  constructor(private searchService: SearchService) {}

  async onModuleInit() {
    // const data: {
    //   county: string;
    //   location: {
    //     lat: number;
    //     lon: number;
    //   };
    //   id: number;
    //   ins_type: InstitutionTypeEnum;
    //   institution_name: string;
    //   number_of_members: number;
    //   city: string;
    // }[] = [];
    // const filePath = `./public_us_schls.csv`;
    // const jsonArray = await csvtojson().fromFile(filePath);
    // let n = 300;
    // for (let i = 0; i < jsonArray.length; i++) {
    //   const jsonData = jsonArray[i];
    //   data.push({
    //     id: ++n,
    //     city: jsonData['CITY'],
    //     county: jsonData['COUNTY'],
    //     ins_type: InstitutionTypeEnum.school,
    //     institution_name: jsonData['real_name'],
    //     location: {
    //       lat: jsonData['LATITUDE'],
    //       lon: jsonData['LONGITUDE'],
    //     },
    //     number_of_members:
    //       +jsonData['POPULATION'] > 0 ? +jsonData['POPULATION'] : 0,
    //   });
    // }
    // console.log(jsonArray.length, data.length);
    // let dd = await this.searchService.initInstitution(data);
  }
}
