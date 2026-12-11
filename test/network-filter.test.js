import test from "node:test";
import assert from "node:assert/strict";
import { filterTimelineResponse } from "../experiments/network-filter/response-filter.js";

function createTweetEntry(entryId, fullText) {
  return {
    entryId,
    content: {
      itemContent: {
        tweet_results: {
          result: {
            __typename: "Tweet",
            legacy: {
              full_text: fullText,
            },
          },
        },
      },
    },
  };
}

test("ホームタイムラインの一致投稿だけを除去しカーソルを残す", () => {
  const response = {
    data: {
      home: {
        home_timeline_urt: {
          instructions: [
            {
              type: "TimelineAddEntries",
              entries: [
                createTweetEntry("tweet-keep", "keep this"),
                createTweetEntry("tweet-remove", "remove keyword"),
                {
                  entryId: "cursor-bottom",
                  content: {
                    __typename: "TimelineTimelineCursor",
                    cursorType: "Bottom",
                    value: "cursor",
                  },
                },
              ],
            },
          ],
        },
      },
    },
  };

  const removedCount = filterTimelineResponse(response, "remove");
  const remainingEntryIds = response.data.home.home_timeline_urt
    .instructions[0].entries.map((entry) => entry.entryId);

  assert.equal(removedCount, 1);
  assert.deepEqual(remainingEntryIds, [
    "tweet-keep",
    "cursor-bottom",
  ]);
});

test("通知メッセージと対象投稿の両方を照合する", () => {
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
    filterTimelineResponse(response, "remove"),
    1,
  );
});

test("引用投稿内の一致で外側の投稿を除去する", () => {
  const response = {
    data: {
      home: {
        home_timeline_urt: {
          instructions: [
            {
              entries: [
                {
                  entryId: "tweet-quote",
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
              ],
            },
          ],
        },
      },
    },
  };

  assert.equal(
    filterTimelineResponse(response, "remove"),
    1,
  );
});

test("長文投稿のnote_tweetを照合する", () => {
  const response = {
    data: {
      home: {
        home_timeline_urt: {
          instructions: [
            {
              entries: [
                {
                  entryId: "tweet-long",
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
              ],
            },
          ],
        },
      },
    },
  };

  assert.equal(
    filterTimelineResponse(response, "remove"),
    1,
  );
});
