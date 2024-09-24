export const UserDocument = {
  settings: {
    analysis: {
      filter: {
        edge_ngram_filter: {
          type: 'edge_ngram',
          min_gram: '1',
          max_gram: '61',
        },
      },
      analyzer: {
        custom_test_analyzer: {
          tokenizer: 'standard',
          filter: ['lowercase', 'edge_ngram_filter'],
        },
        english_analyzer: {
          type: 'standard',
        },
      },
    },
  },
  mappings: {
    properties: {
      user_name: {
        type: 'text',
        fields: {
          keyword: {
            type: 'text',
            analyzer: 'english_analyzer',
          },
        },
        analyzer: 'custom_test_analyzer',
        search_analyzer: 'english_analyzer',
      },
      id: {
        type: 'keyword',
      },
      gender: {
        type: 'keyword',
      },
      grade: {
        type: 'keyword',
      },
      insti_id: {
        type: 'keyword',
      },
      is_deactivate: {
        type: 'boolean',
      },
      is_banned: {
        type: 'boolean',
      },
    },
  },
};

export const RelationsDocument = {
  mappings: {
    properties: {
      id: {
        type: 'keyword',
      },
      friends: {
        type: 'nested',
        properties: {
          friend_id: {
            type: 'keyword',
          },
          status: {
            type: 'keyword',
          },
          last_updt_time: {
            type: 'date',
            format: 'epoch_millis',
          },
        },
      },
    },
  },
};

export const ContactsDocument = {
  mappings: {
    properties: {
      number: {
        type: 'long',
      },
      from_user: {
        type: 'long',
      },
      on_app_id: {
        type: 'long',
      },
      invited_users: {
        type: 'long',
      },
      drips_count: {
        type: 'integer',
      },
      is_ten_digit: {
        type: 'boolean',
      },
    },
  },
};

export const ActivityDocument = {
  settings: {
    index: {
      'sort.field': 'selected_time',
      'sort.order': 'desc',
    },
  },
  mappings: {
    properties: {
      // make sure it's handling
      selected_user_id: {
        type: 'keyword',
      },
      selected_number_id: {
        type: 'keyword',
      },
      from_user_id: {
        type: 'keyword',
      },
      from_number_id: {
        type: 'keyword',
      },
      type: {
        type: 'keyword',
      },
      id: {
        type: 'keyword',
      },
      question_id: {
        type: 'keyword',
      },
      has_seen: {
        type: 'boolean',
      },
      selected_time: {
        type: 'date',
        format: 'epoch_millis',
      },
    },
  },
};

export const feedNotifDocument = {
  settings: {
    index: {
      'sort.field': 'creation_datetime',
      'sort.order': 'desc',
    },
  },
  mappings: {
    properties: {
      for_user_id: {
        type: 'keyword',
      },
      id: {
        type: 'keyword',
      },
      creation_datetime: {
        type: 'date',
        format: 'epoch_millis',
      },
    },
  },
};

export const InstitutionDocument = {
  settings: {
    analysis: {
      analyzer: {
        indexing_analyzer: {
          type: 'custom',
          tokenizer: 'standard',
          filter: ['lowercase', 'edge_ngram_filter'],
        },
        search_analyze: {
          type: 'custom',
          tokenizer: 'standard',
          filter: ['lowercase'],
        },
      },
      filter: {
        edge_ngram_filter: {
          type: 'edge_ngram',
          min_gram: 1,
          max_gram: 20,
        },
      },
    },
  },
  mappings: {
    properties: {
      county: {
        type: 'text',
        analyzer: 'indexing_analyzer',
        search_analyzer: 'search_analyze',
        fields: {
          keyword: {
            type: 'keyword',
            ignore_above: 256,
          },
        },
      },
      location: {
        type: 'geo_point',
      },
      id: {
        type: 'text',
        fields: {
          keyword: {
            type: 'keyword',
            ignore_above: 256,
          },
        },
      },
      ins_type: {
        type: 'text',
        fields: {
          keyword: {
            type: 'keyword',
            ignore_above: 256,
          },
        },
      },
      institution_name: {
        type: 'text',
        analyzer: 'indexing_analyzer',
        search_analyzer: 'search_analyze',
        fields: {
          keyword: {
            type: 'keyword',
            ignore_above: 256,
          },
        },
      },
      number_of_members: {
        type: 'long',
      },
      city: {
        type: 'text',
        fields: {
          keyword: {
            type: 'keyword',
            ignore_above: 256,
          },
        },
      },
    },
  },
};

export const globalScores = {
  settings: {
    index: {
      'sort.field': ['score', 'count'],
      'sort.order': ['desc', 'desc'],
    },
  },
  mappings: {
    properties: {
      number_id: {
        type: 'keyword',
      },
      category: {
        type: 'keyword',
      },
      score: {
        type: 'double',
      },
      count: {
        type: 'double',
      },
      on_app_id: {
        type: 'keyword',
      },
      gi: {
        type: 'integer',
      },
    },
  },
};

// TODO: update to this
// number_id
// category
// last_choosen_time
// is_premium
// is_premium_week_end_time
// is_premium_removed_time
// reactivate_golden
// has_invited
// has_been_invited
// total_premium_picked
// total_picked

export const specialUsersNew = {
  mappings: {
    properties: {
      number_id: {
        type: 'keyword',
      },
      gi: {
        type: 'integer',
      },
      permanent_chances: {
        type: 'integer',
      },
      category: {
        type: 'keyword',
      },
      last_picked_time: {
        type: 'date',
        format: 'epoch_millis',
      },
      product_chance_interval: {
        type: 'keyword',
      },
      total_chances_limit: {
        type: 'integer',
      },
      user_types: {
        type: 'keyword',
      },
      total_picked: {
        type: 'integer',
      },
      last_temp_chances_update_at: {
        type: 'date',
        format: 'epoch_millis',
      },
      remove_key_at: {
        type: 'date',
        format: 'epoch_millis',
      },
      on_app_id: {
        type: 'keyword',
      },
    },
  },
};

// export const specialUsers = {
//   settings: {
//     index: {
//       'sort.field': ['last_choosen_time', 'total_picked'],
//       'sort.order': ['desc', 'desc'],
//     },
//   },
//   mappings: {
//     properties: {
//       number_id: {
//         type: 'keyword',
//       },
//       category: {
//         type: 'keyword',
//       },
//       last_choosen_time: {
//         type: 'date',
//         format: 'epoch_millis',
//       },
//       main_product_type: {
//         type: 'keyword',
//       },
//       product_end_time: {
//         type: 'date',
//         format: 'epoch_millis',
//       },
//       reactivate_product_max_time: {
//         type: 'date',
//         format: 'epoch_millis',
//       },
//       reactivate_golden_time_start: {
//         type: 'date',
//         format: 'epoch_millis',
//       },
//       reactivate_golden_time_end: {
//         type: 'date',
//         format: 'epoch_millis',
//       },
//       has_invited: {
//         type: 'integer',
//       },
//       has_been_invited: {
//         type: 'integer',
//       },
//       total_premium_picked: {
//         type: 'integer',
//       },
//       total_picked: {
//         type: 'integer',
//       },
//       remove_key: {
//         type: 'date',
//         format: 'epoch_millis',
//       },
//     },
//   },
// };

// export const powerUser = {
//   settings: {
//     index: {
//       'sort.field': ['score', 'count'],
//       'sort.order': ['desc', 'desc'],
//     },
//   },
//   mappings: {
//     properties: {
//       number_id: {
//         type: 'keyword',
//       },
//       category: {
//         type: 'keyword',
//       },
//       count: {
//         type: 'integer',
//       },
//       score: {
//         type: 'double',
//       },
//       last_choosed_time: {
//         type: 'date',
//         format: 'epoch_millis',
//       },
//       is_premium: {
//         type: 'boolean',
//       },
//       is_premium_removed_time: {
//         type: 'date',
//         format: 'epoch_millis',
//       },
//       reactivate_golden: {
//         type: 'boolean',
//       },
//       reactivate_normal: {
//         type: 'boolean',
//       },
//       has_invited: {
//         type: 'integer',
//       },
//       has_been_invited: {
//         type: 'integer',
//       },
//       is_new: {
//         type: 'boolean',
//       },
//     },
//   },
// };
