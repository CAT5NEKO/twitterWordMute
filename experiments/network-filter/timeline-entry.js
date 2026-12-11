export function collectEntryTexts(entry) {
  const texts = [];

  collectItemContentTexts(
    entry?.content?.itemContent,
    texts,
  );
  collectItemContentTexts(
    entry?.item?.itemContent,
    texts,
  );

  const moduleItems = entry?.content?.items;

  if (Array.isArray(moduleItems)) {
    for (const moduleItem of moduleItems) {
      collectItemContentTexts(
        moduleItem?.item?.itemContent ?? moduleItem?.itemContent,
        texts,
      );
    }
  }

  return texts.filter(Boolean);
}

export function collectItemContentTexts(itemContent, texts) {
  if (!itemContent || typeof itemContent !== "object") {
    return;
  }

  collectTweetResultTexts(
    itemContent?.tweet_results?.result,
    texts,
  );
  collectTweetResultTexts(
    itemContent?.tweet_result?.result,
    texts,
  );
  collectNotificationTexts(
    itemContent?.notification_results?.result,
    texts,
  );
}

function collectNotificationTexts(notification, texts) {
  if (!notification || typeof notification !== "object") {
    return;
  }

  if (notification.rich_message?.text) {
    texts.push(notification.rich_message.text);
  }

  if (notification.message?.text) {
    texts.push(notification.message.text);
  }

  const targetObjects = notification.template?.target_objects;

  if (Array.isArray(targetObjects)) {
    for (const targetObject of targetObjects) {
      collectTweetResultTexts(
        targetObject?.tweet_results?.result,
        texts,
      );
    }
  }
}

function collectTweetResultTexts(result, texts) {
  if (!result || typeof result !== "object") {
    return;
  }

  if (result.__typename === "TweetWithVisibilityResults") {
    collectTweetResultTexts(result.tweet, texts);
    return;
  }

  if (result.__typename === "TweetTombstone") {
    const tombstoneText = result.tombstone?.text?.text;
    if (tombstoneText) {
      texts.push(tombstoneText);
    }
    return;
  }

  const noteText =
    result.note_tweet?.note_tweet_results?.result?.text;
  const legacyText = result.legacy?.full_text;

  if (noteText) {
    texts.push(noteText);
  } else if (legacyText) {
    texts.push(legacyText);
  }

  collectTweetResultTexts(
    result.quoted_status_result?.result,
    texts,
  );
}
