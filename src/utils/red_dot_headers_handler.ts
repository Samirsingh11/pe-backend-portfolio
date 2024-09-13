import { SearchService } from '../search/search.service';

export const redDotHeadersHandler = async (
  user_id: number,
  searchService: SearchService,
  req,
) => {
  const data = await searchService.getDataForAutoRefetchAndRedDots(
    user_id,
    true,
  );

  const payloadToSend = {};
  if (data.redDotFriendsScreen != null) {
    payloadToSend['afrd_do'] = data.redDotFriendsScreen;
  }
  if (data.refetchActivity == true) {
    payloadToSend['ara_do'] = data.refetchActivity;
  }
  if (data.refetchInbox == true) {
    payloadToSend['ara_do'] = data.refetchInbox;
  }
  if (data.redDotFriendsScreenLastTime != null) {
    payloadToSend['afs_do'] = data.redDotFriendsScreenLastTime;
  }

  Object.keys(payloadToSend).map((r) => {
    req.res.setHeader(r, payloadToSend[r]);
  });
};
