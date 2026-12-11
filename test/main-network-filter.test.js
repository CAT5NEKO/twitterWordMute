import test from "node:test";
import assert from "node:assert/strict";
import { compileKeywordMatcher } from "../src/shared/compile-keyword-matcher.js";
import { filterTimelineResponse } from "../src/network/filter-timeline-response.js";

function createMatcher(pattern) {
  return compileKeywordMatcher([
    {
      pattern,
      mode: "substring",
      caseSensitive: false,
    },
  ]);
}

function createOptions(overrides = {}) {
  return {
    matchQuotedPost: true,
    matchAuthorName: false,
    matchAltText: false,
    ...overrides,
  };
}

function createTweetEntry(entryId, fullText) {
  return {
    entryId,
    content: {
      itemContent: {
        tweet_results: {
          result: {
            legacy: {
              full_text: fullText,
            },
          },
        },
      },
    },
  };
}

function createHomeResponse(entries) {
  return {
    data: {
      home: {
        home_timeline_urt: {
          instructions: [
            {
              type: "TimelineAddEntries",
              entries,
            },
          ],
        },
      },
    },
  };
}

test("ホームタイムラインの一致投稿だけを除去しカーソルを残す", () => {
  const response = createHomeResponse([
    createTweetEntry("keep", "keep this"),
    createTweetEntry("remove", "remove keyword"),
    {
      entryId: "cursor-bottom",
      content: {
        __typename: "TimelineTimelineCursor",
        cursorType: "Bottom",
        value: "cursor",
      },
    },
  ]);

  const removedCount = filterTimelineResponse(
    response,
    createMatcher("remove"),
    createOptions(),
  );

  assert.equal(removedCount, 1);
  assert.deepEqual(
    response.data.home.home_timeline_urt.instructions[0]
      .entries.map((entry) => entry.entryId),
    ["keep", "cursor-bottom"],
  );
});

test("引用投稿は設定に応じて照合する", () => {
  const createResponse = () =>
    createHomeResponse([
      {
        entryId: "quote",
        content: {
          itemContent: {
            tweet_results: {
              result: {
                legacy: {
                  full_text: "outer commentary",
                },
                quoted_status_result: {
                  result: {
                    legacy: {
                      full_text: "remove quoted",
                    },
                  },
                },
              },
            },
          },
        },
      },
    ]);

  const disabledResponse = createResponse();
  const enabledResponse = createResponse();

  assert.equal(
    filterTimelineResponse(
      disabledResponse,
      createMatcher("remove"),
      createOptions({ matchQuotedPost: false }),
    ),
    0,
  );
  assert.equal(
    filterTimelineResponse(
      enabledResponse,
      createMatcher("remove"),
      createOptions({ matchQuotedPost: true }),
    ),
    1,
  );
});

test("投稿者名は設定に応じて照合する", () => {
  const createResponse = () =>
    createHomeResponse([
      {
        entryId: "author",
        content: {
          itemContent: {
            tweet_results: {
              result: {
                legacy: {
                  full_text: "body",
                },
                core: {
                  user_results: {
                    result: {
                      legacy: {
                        name: "remove author",
                        screen_name: "remove_author",
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    ]);

  assert.equal(
    filterTimelineResponse(
      createResponse(),
      createMatcher("remove"),
      createOptions({ matchAuthorName: false }),
    ),
    0,
  );
  assert.equal(
    filterTimelineResponse(
      createResponse(),
      createMatcher("remove"),
      createOptions({ matchAuthorName: true }),
    ),
    1,
  );
});

test("通知メッセージと対象投稿を照合する", () => {
  const response = {
    data: {
      viewer: {
        timeline_response: {
          timeline: {
            instructions: [
              {
                entries: [
                  {
                    entryId: "notification-1",
                    content: {
                      itemContent: {
                        notification_results: {
                          result: {
                            __typename: "TimelineNotification",
                            rich_message: {
                              text: "Alice liked your post",
                            },
                            template: {
                              target_objects: [
                                {
                                  tweet_results: {
                                    result: {
                                      legacy: {
                                        full_text: "remove target",
                                      },
                                    },
                                  },
                                },
                              ],
                            },
                          },
                        },
                      },
                    },
                  },
                ],
              },
            ],
          },
        },
      },
    },
  };

  assert.equal(
    filterTimelineResponse(
      response,
      createMatcher("remove"),
      createOptions(),
    ),
    1,
  );
});

test("長文投稿のnote_tweetを照合する", () => {
  const response = createHomeResponse([
    {
      entryId: "long",
      content: {
        itemContent: {
          tweet_results: {
            result: {
              legacy: {
                full_text: "truncated",
              },
              note_tweet: {
                note_tweet_results: {
                  result: {
                    text: "full text with remove",
                  },
                },
              },
            },
          },
        },
      },
    },
  ]);

  assert.equal(
    filterTimelineResponse(
      response,
      createMatcher("remove"),
      createOptions(),
    ),
    1,
  );
});

test("画像の代替テキストは設定に応じて照合する", () => {
  const createResponse = () =>
    createHomeResponse([
      {
        entryId: "alt",
        content: {
          itemContent: {
            tweet_results: {
              result: {
                legacy: {
                  full_text: "body",
                  entities: {
                    media: [
                      {
                        ext_alt_text: "remove alt",
                      },
                    ],
                  },
                },
              },
            },
          },
        },
      },
    ]);

  assert.equal(
    filterTimelineResponse(
      createResponse(),
      createMatcher("remove"),
      createOptions({ matchAltText: false }),
    ),
    0,
  );
  assert.equal(
    filterTimelineResponse(
      createResponse(),
      createMatcher("remove"),
      createOptions({ matchAltText: true }),
    ),
    1,
  );
});
