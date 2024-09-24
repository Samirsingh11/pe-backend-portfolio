import { oneDayMilis } from './utils/expiry_time.util';

export const userResultLength = 20;
export const friendsOfFriendsLength = 10;
export const fromSchoolLength = 10;
export const fromContactLength = 10;
export const fromContactToInviteLength = 20;

export const totalInstiLength = 15;
export const profileSuggestionTotalLen = 10;
export const profileSuggestionSeeAllLimit = 5;
export const getProductQuestion = 10;

export const AppConstants = {
  paginationTtl: 20 * 60 * 1000,
  paginationPushTtlIncreaseBy: 10 * 60 * 1000,
};

// standart 6 low chances before decay reset will be high intially with decay evetually

export const userIdToNumberIdExpiry = 10 * 60 * 1000;
export const numberIdToUserIdExpiry = 10 * 60 * 1000;
export const mainListProbability = 0.85;
export const esGlobalMinScore = 1.00000018; // nax 3 chances for global users because of context and distance at best case (random) (as of now no meaning)
export const globalLowScoreProbability = 0.87; // greater than it
export const specialLowScoreProbability = 0.87; // greater than it
export const schoolUserRandomProp = 0.92;
export const friendUserRandomProp = 0.92;
export const randomContactRandomProp = 0.92;
export const esSpecialMinScore = 0.0001; // max 3 chances depending on other factors distance power and all
export const randomContactUserMinScoreLowPotentialUser = 0.09466; // total 6 chances
export const randomContactUserDecay = 0.6; // low potential user per select
export const eleminatingAfterOnAppUserPowerProp = 0.12; // 12 percent probabilty of getting boost of new user for already shown user
export const SchoolUsersWithNearestNeighboursDecay = 0.6; // low potential user decay per select
export const SchoolUsersWithNearestNeighboursEleminatingBoostPowerProp = 0.2; // 20 percent probability of grade score boost
export const SchoolUsersWithNearestNeighboursMinScoreLowPotentialUser = 0.2612736; // total 6 chances each after two minutes
export const distanceBasedTopContactsNotOnAppDecay = 0.6;
export const distanceBasedTopContactsNotOnAppEleminatingBoostPowerProp = 0.6;
export const prevUserStorageTimeInSeconds = 4 * 60 * 60;
export const optionsRecreateTimeForNewUser = 5 * 60 * 1000;
export const optionsRecreateTimeForOldUser = 30 * 60 * 1000;
export const globalMaxDecay = 0.65; // because of context have very low decay
export const specialUserMaxDecay = 0.65; // because of context have very low decay
export const notSoSpecialUserMaxDecay = 0.2;
export const defaultEmojiUrl = 'http://portfolio.example.invalid/';
export const nonSubCategoryInverseSelectionPercetage = 0.97;
