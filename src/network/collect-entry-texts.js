const DEFAULT_MATCH_OPTIONS = Object.freeze({
  matchQuotedPost: true,
  matchAuthorName: false,
  matchAltText: false,
});

export function collectEntryTexts(
  entry,
  options = DEFAULT_MATCH_OPTIONS,
) {
  const groups = createTextGroups();

  collectEntryGroups(entry, groups);

  const texts = [...groups.own];

  if (options.matchQuotedPost) {
    texts.push(...groups.quote);
  }

  if (options.matchAuthorName) {
    texts.push(...groups.author);
  }

  if (options.matchAltText) {
    texts.push(...groups.alt);
  }

  return texts.filter(Boolean);
}

function createTextGroups() {
  return {
    own: [],
    quote: [],
    author: [],
    alt: [],
  };
}

function collectEntryGroups(entry, groups) {
  collectItemContentGroups(
    entry?.content?.itemContent,
    groups,
  );
  collectItemContentGroups(
    entry?.item?.itemContent,
    groups,
  );

  const moduleItems = entry?.content?.items;

  if (Array.isArray(moduleItems)) {
    for (const moduleItem of moduleItems) {
      collectItemContentGroups(
        moduleItem?.item?.itemContent ??
          moduleItem?.itemContent,
        groups,
      );
    }
  }
}

function collectItemContentGroups(itemContent, groups) {
  if (!itemContent || typeof itemContent !== "object") {
    return;
  }

  collectTweetResultGroups(
    itemContent.tweet_results?.result,
    groups,
    false,
  );
  collectTweetResultGroups(
    itemContent.tweet_result?.result,
    groups,
    false,
  );
  collectNotificationGroups(
    itemContent.notification_results?.result,
    groups,
  );
}

function collectNotificationGroups(notification, groups) {
  if (!notification || typeof notification !== "object") {
    return;
  }

  if (notification.rich_message?.text) {
    groups.own.push(notification.rich_message.text);
  }

  if (notification.message?.text) {
    groups.own.push(notification.message.text);
  }

  const targetObjects = notification.template?.target_objects;

  if (Array.isArray(targetObjects)) {
    for (const targetObject of targetObjects) {
      collectTweetResultGroups(
        targetObject?.tweet_results?.result,
        groups,
        false,
      );
    }
  }

  const fromUsers = notification.template?.from_users;

  if (Array.isArray(fromUsers)) {
    for (const fromUser of fromUsers) {
      collectUserGroups(
        fromUser?.user_results?.result,
        groups,
      );
    }
  }
}

function collectTweetResultGroups(result, groups, isQuoted) {
  if (!result || typeof result !== "object") {
    return;
  }

  if (result.__typename === "TweetWithVisibilityResults") {
    collectTweetResultGroups(result.tweet, groups, isQuoted);
    return;
  }

  if (result.__typename === "TweetTombstone") {
    const tombstoneText = result.tombstone?.text?.text;
    if (tombstoneText) {
      pushText(groups, isQuoted, tombstoneText);
    }
    return;
  }

  const noteText =
    result.note_tweet?.note_tweet_results?.result?.text;
  const legacyText = result.legacy?.full_text;

  if (noteText) {
    pushText(groups, isQuoted, noteText);
  } else if (legacyText) {
    pushText(groups, isQuoted, legacyText);
  }

  collectUserGroups(
    result.core?.user_results?.result,
    groups,
  );
  collectMediaAltTexts(result.legacy, groups);
  collectTweetResultGroups(
    result.quoted_status_result?.result,
    groups,
    true,
  );
}

function collectUserGroups(user, groups) {
  if (!user || typeof user !== "object") {
    return;
  }

  const displayName = user.legacy?.name ?? user.core?.name;
  const screenName =
    user.legacy?.screen_name ?? user.core?.screen_name;

  if (displayName) {
    groups.author.push(displayName);
  }

  if (screenName) {
    groups.author.push(`@${screenName}`);
  }
}

function collectMediaAltTexts(legacy, groups) {
  const mediaItems =
    legacy?.extended_entities?.media ??
    legacy?.entities?.media;

  if (!Array.isArray(mediaItems)) {
    return;
  }

  for (const mediaItem of mediaItems) {
    if (mediaItem?.ext_alt_text) {
      groups.alt.push(mediaItem.ext_alt_text);
    }
  }
}

function pushText(groups, isQuoted, text) {
  if (isQuoted) {
    groups.quote.push(text);
    return;
  }

  groups.own.push(text);
}
