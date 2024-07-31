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
        type: 'keyword',
      },
      from_user: {
        type: 'keyword',
      },
      on_app_id: {
        type: 'keyword',
      },
      invited_users: {
        type: 'keyword',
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
