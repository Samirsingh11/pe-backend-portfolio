const { Client } = require('@elastic/elasticsearch');
const client = new Client({ node: 'http://localhost:9200' });

const randomRangeSleep = async (max, min) => {
  return await new Promise((resolve, reject) => {
    setInterval(() => {
      resolve();
    }, Math.floor(Math.random() * (max - min + 1) + min) * 1000);
  });
};

async function clearOldData() {
  try {
    const resp = await client.indices.exists({
      index: 'user_relations',
    });

    if (resp) {
      await client.indices.delete({ index: 'user_relations' });
      console.log('Old data cleared successfully.');
    } else {
      console.log('Index does not exist. Skipping deletion of old data.');
    }
  } catch (error) {
    console.error('Error clearing old data:', error);
  }
}

async function createIndex() {
  try {
    const schema = {
      mappings: {
        properties: {
          user_id: { type: 'keyword' },
          friends: {
            type: 'nested',
            properties: {
              friend_id: { type: 'keyword' },
              status: { type: 'keyword' },
            },
          },
        },
      },
    };

    await client.indices.create({
      index: 'user_relations',
      body: schema,
    });

    console.log('Index created successfully.');
  } catch (error) {
    console.error('Error creating index:', error);
  }
}

async function populateData() {
  try {
    const usersCount = 2000;
    const friendsCount = 1500 + Math.floor(Math.random() * 500);

    let users = [];
    for (let i = 1; i <= usersCount; i++) {
      let user = {
        id: `user${i}`,
        user_id: `user${i}`,
        friends: [],
      };

      users.push(user);
    }

    // Bulk index users data into Elasticsearch
    let bulkBody = [];
    users.forEach((user) => {
      bulkBody.push({ index: { _index: 'user_relations', _id: user.id } });
      bulkBody.push(user);
    });

    const resp = await client.bulk({
      refresh: true,
      body: bulkBody,
    });

    console.log({ resp });

    // await Promise.all(
    //   users.map((user) => createFriends(user, users, friendsCount)),
    // );

    console.log('refreshing');
    await client.indices.refresh({ index: 'user_relations' });
    console.log('sleeping');
    await randomRangeSleep(10, 5);
    console.log('continue');

    let local_break = 100;
    let promises = [];
    for (let i = 0; i < users.length; i++) {
      promises.push(createFriends(users[i], users, friendsCount));

      if ((i % local_break == 0 && i > 0) || i == users.length) {
        console.log(`batch started: ${i}`);
        await Promise.all(promises);
        promises = [];
      }
      console.log(`batch completed: ${i}`);
    }

    // if (bulkResponse.errors) {
    //   console.error('Error inserting data:', bulkResponse.errors);
    // } else {
    //   console.log(`Indexed ${users.length} users successfully.`);
    // }
  } catch (error) {
    console.error('Error populating data:', error);
  }
}

async function updateFriendsInBatches(
  documentId,
  friendsToAdd,
  column,
  batchSize = 50,
) {
  const chunks = []; // Array to hold batches of friendsToAdd
  for (let i = 0; i < friendsToAdd.length; i += batchSize) {
    chunks.push(friendsToAdd.slice(i, i + batchSize));
  }

  for (const chunk of chunks) {
    try {
      let resp = await client.update({
        index: 'user_relations',
        id: documentId,
        retry_on_conflict: 3,
        body: {
          script: {
            source: `ctx._source.${column}.addAll(params.user_matches_id)`,
            params: {
              user_matches_id: chunk,
            },
          },
        },
      });
    } catch (error) {
      console.error(`Error updating friends in batch: ${error}`);
      //   throw error;
    }
  }
}

async function createFriends(user, users, friendsCount) {
  const userIndex = parseInt(user.user_id.replace('user', ''), 10) - 1;

  let friendsToAdd = [];
  for (let j = 1; j <= friendsCount; j++) {
    let friendIndex = Math.floor(Math.random() * users.length);
    while (
      friendIndex === userIndex ||
      user.friends.some((f) => f.friend_id === users[friendIndex].user_id)
    ) {
      friendIndex = Math.floor(Math.random() * users.length);
    }

    friendsToAdd.push({
      user_id: users[friendIndex].user_id,
      status: 'accepted', // You can adjust status as needed
    });

    // Batch size control
    if (friendsToAdd.length >= 100) {
      // Adjust batch size as needed
      await updateFriendsInBatches(user.user_id, friendsToAdd, 'friends');
      await randomRangeSleep(0.01, 0.5);
      friendsToAdd = [];
    }
  }

  // Final batch
  if (friendsToAdd.length > 0) {
    await updateFriendsInBatches(user.user_id, friendsToAdd, 'friends');
  }

  console.log(`Created friends for ${user.user_id}: ${user.friends.length}`);
}

async function run() {
  await clearOldData();
  await createIndex();
  await populateData();
  client.close();
}

run().catch(console.error);
