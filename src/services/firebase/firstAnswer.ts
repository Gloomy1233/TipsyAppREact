interface Answer {
  metadata: { fromCache: boolean };
}

/**
 * Whether a listener's answer may be believed.
 *
 * After ten seconds without the server, Firestore answers from the phone's
 * memory. There, "nothing" only means it doesn't know yet: a profile would look
 * deleted and a chat list empty. So the first "nothing" must come from the
 * server. Needs `includeMetadataChanges`, or the server's own "nothing" is never
 * reported after the uncertain one.
 */
export function firstAnswer() {
  let known = false;
  return (answer: Answer, nothing: boolean): boolean => {
    known ||= !(nothing && answer.metadata.fromCache);
    return known;
  };
}
