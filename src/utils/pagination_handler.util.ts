import { AppConstants } from '../app.constants';
import {} from '../search/search.service';

export const paginationHandler = (
  prev_ids: any[],
  pagination_key: number,
  total_len = 12,
) => {
  let to_fetch_old_ids = [];
  let feed_per_call = total_len;
  let prev_idx_dict = {};
  prev_ids.map((r) => {
    prev_idx_dict[r] = 1;
  });
  if (pagination_key) {
    prev_ids = prev_ids.reverse();
    let idx = prev_ids.findIndex((r) => r == pagination_key) + 1;
    if (idx == 0) {
      idx = prev_ids.length;
      // if (!prev_ids?.length) {
      //   idx = prev_ids.length;
      // } else {
      //   if (search_from === searchFromFunction.slick_user) {
      //     idx = prev_ids.length;
      //   } else if (search_from === searchFromFunction.os_user) {
      //     return {
      //       prev_ids,
      //       to_fetch_old_ids: [],
      //       pagination_key_returning: pagination_key,
      //       feed_per_call,
      //     };
      //   } else {
      //     throw new BadRequestException('invalid request');
      //   }
      // }
    }

    feed_per_call = Math.max(feed_per_call - (prev_ids.length - idx), 0);

    to_fetch_old_ids = prev_ids.slice(idx, idx + (total_len - feed_per_call));
    prev_ids = prev_ids.slice(0, idx);
  } else {
    prev_ids = [];
    to_fetch_old_ids = [];
    feed_per_call = total_len;
    prev_idx_dict = {};
  }

  return {
    prev_ids,
    to_fetch_old_ids,
    pagination_key_returning: pagination_key,
    feed_per_call,
    prev_idx_dict,
  };
};
