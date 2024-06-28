const { Client } = require('@elastic/elasticsearch');
const fs = require('fs');
const util = require('util');

const client = new Client({ node: 'http://localhost:9200' });

const OUTPUT_FILE = 'friends_of_friends_log.txt';
const NUM_USERS = 20000; // Total number of users

async function getDirectFriends(userId) {
  const body = await client.search({
    index: 'user_relations',
    body: {
      query: {
        term: { user_id: userId },
      },
    },
  });

  if (body.hits.hits.length === 0) {
    return [];
  }

  //   console.log(body.hits.hits[0]._source.friends);

  const friends = body.hits.hits[0]._source.friends
    .filter((friend) => friend.status === 'accepted')
    .map((friend) => friend.user_id);

  return friends;
}

async function getFriendsOfFriends(directFriends) {
  const startTime = new Date().getTime();
  const body = await client.search({
    index: 'user_relations',
    _source: ['user_id'],
    body: {
      size: 1,
      query: {
        bool: {
          must: [
            {
              nested: {
                path: 'friends',
                query: {
                  bool: {
                    must: [
                      { terms: { 'friends.user_id': directFriends } },
                      { term: { 'friends.status': 'accepted' } },
                    ],
                  },
                },
              },
            },
          ],
          must_not: [{ terms: { user_id: directFriends } }],
        },
      },
      aggs: {
        friends_of_friends: {
          terms: {
            field: 'user_id',
            size: 50,
            order: { 'mutual_friends_count>mutual_friends>doc_count': 'desc' },
          },
          aggs: {
            mutual_friends_count: {
              nested: { path: 'friends' },
              aggs: {
                mutual_friends: {
                  filter: { terms: { 'friends.user_id': directFriends } },
                  aggs: {
                    doc_count: {
                      value_count: {
                        field: 'friends.f', // Ensure this field matches your mapping
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  const endTime = new Date().getTime();
  const duration = endTime - startTime;
  c;
  const friendsOfFriends = body.aggregations.friends_of_friends.buckets.map(
    (bucket) => ({
      friend_id: bucket.key,
      mutual_friends_count:
        bucket.mutual_friends_count.mutual_friends.doc_count.value,
    }),
  );

  return { friendsOfFriends, duration };
}

async function logResults(
  userId,
  directFriendsCount,
  friendsOfFriends,
  duration,
) {
  const logEntry = `User: ${userId}, Direct Friends Count: ${directFriendsCount}, Time Taken: ${duration}ms, data: ${JSON.stringify(
    friendsOfFriends,
  )}\n`;
  console.log(logEntry);

  // Append to file
  await util.promisify(fs.appendFile)(OUTPUT_FILE, logEntry);
}

async function processUsers() {
  for (let i = 1; i < 200; i++) {
    const userId = `user${i}`;

    try {
      const directFriends = await getDirectFriends(userId);
      const { friendsOfFriends, duration } = await getFriendsOfFriends(
        directFriends,
      );
      const directFriendsCount = directFriends.length;

      await logResults(userId, directFriendsCount, friendsOfFriends, duration);
    } catch (error) {
      console.error(`Error processing user ${userId}:`, error);
    }
  }
}

async function main() {
  try {
    // Ensure the output file starts fresh
    await util.promisify(fs.writeFile)(OUTPUT_FILE, '');

    await processUsers();

    console.log('Processing complete. Results logged to', OUTPUT_FILE);
  } catch (error) {
    console.error('Main error:', error);
  }
}

main();
