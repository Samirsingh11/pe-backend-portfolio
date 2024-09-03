import { Module, OnModuleInit, forwardRef } from '@nestjs/common';
import {
  CacheHelperService,
  eventDataListenerNameEnum,
} from './cache_helper.service';
import { CacheHelperController } from './cache_helper.controller';
import { RedisGraphNodes, RedisGraphRelations } from './enum/cache_helper.enum';
import { RelationsStatusEnum } from '../relations/enums/relations.enum';

@Module({
  controllers: [CacheHelperController],
  providers: [CacheHelperService],
  exports: [CacheHelperService],
})
export class CacheHelperModule implements OnModuleInit {
  constructor(private cacheHelperService: CacheHelperService) {}
  async onModuleInit() {
    // let promises = [];
    let limit = 100000;
    // for (let i = 0; i < limit; i++) {
    //   promises.push(
    //     this.cacheHelperService.graphUpsertNode({ id: i, nId: i * 100 }),
    //   );
    //   if ((i > 0 && i % 1000 == 0) || i - 1 == limit) {
    //     console.log(`processing ${i}`);
    //     await Promise.all(promises);
    //   }
    // }

    // await Promise.all(promises);

    //   // relations
    //   limit = 100000;
    //   const promises = [];
    //   for (let i = 0; i < limit; i++) {
    //     const user1Idx = Math.floor(Math.random() * limit);
    //     const user2Idx = (() => {
    //       let unq = false;
    //       while (!unq) {
    //         const u2 = Math.floor(Math.random() * limit);
    //         if (u2 != user1Idx) {
    //           return u2;
    //         }
    //       }
    //     })();
    //     promises.push(
    //       this.cacheHelperService.graphCreateOrUpdateRelations(
    //         [{ id: user1Idx }, { id: user2Idx }],
    //         RedisGraphRelations.relation,
    //         [RelationsStatusEnum.approved, RelationsStatusEnum.approved],
    //       ),
    //     );
    //     if ((i > 0 && i % 1000 == 0) || i - 1 == limit) {
    //       console.log(`processing ${i}`);
    //       await Promise.all(promises);
    //     }
    //   }

    //   await Promise.all(promises);
    // }
  }
}
