import React, { useState } from "react";
import { ScrollView } from "react-native";
import { AppText, Button, Input, Sheet, useToast } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import { copy } from "@/copy";

/** The rules hold these too: firebase/firestore.rules. */
const ANNOUNCEMENT_MAX = 1000;
const QUESTION_MAX = 300;
const POLL_OPTIONS_MAX = 10;

interface Props {
  eventId: string;
  visible: boolean;
  onClose: () => void;
}

/** One message to everyone on the list. */
export function AnnounceSheet({ eventId, visible, onClose }: Props) {
  const userId = useMyUserId();
  const toast = useToast();
  const [text, setText] = useState("");
  const send = useAction(
    async () => {
      if (!userId) return;
      await getApi().postAnnouncement(eventId, userId, text.trim(), false);
      setText("");
      onClose();
      toast.show("success", copy.hostSheets.everyoneOnTheList);
    },
    { title: copy.hostSheets.couldntSendIt },
  );
  return (
    <Sheet visible={visible} onClose={onClose} label={copy.hostSheets.tellEveryone}>
      <AppText variant="heading" className="mb-1.5">
        {copy.hostSheets.tellEveryone}
      </AppText>
      <AppText variant="caption" className="mb-4">
        {copy.hostSheets.itGoesToEveryone}
      </AppText>
      <Input
        label={copy.hostSheets.yourMessage}
        placeholder={copy.hostSheets.theRooftopBarIs}
        multiline
        multilineHeight={80}
        value={text}
        onChangeText={setText}
        maxLength={ANNOUNCEMENT_MAX}
        error={send.error ?? undefined}
        containerClassName="mb-5"
      />
      <Button
        title={copy.hostSheets.sendToEveryone}
        size="lg"
        fullWidth
        disabled={!text.trim()}
        loading={send.busy}
        onPress={() => send.run()}
      />
    </Sheet>
  );
}

/** A question with a few answers. */
export function PollSheet({ eventId, visible, onClose }: Props) {
  const userId = useMyUserId();
  const [question, setQuestion] = useState("");
  const [answers, setAnswers] = useState("");
  const options = [...new Set(answers.split("\n").map((o) => o.trim()).filter(Boolean))];
  const start = useAction(
    async () => {
      if (!userId) return;
      await getApi().createPoll(eventId, userId, question.trim(), options);
      setQuestion("");
      setAnswers("");
      onClose();
    },
    { title: copy.hostSheets.couldntStartThePoll },
  );
  return (
    <Sheet visible={visible} onClose={onClose} label={copy.hostSheets.askTheCrowd}>
      <ScrollView
        className="shrink"
        contentContainerClassName="gap-5"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <AppText variant="heading">{copy.hostSheets.askTheCrowd}</AppText>
        <Input
          label={copy.hostSheets.question}
          placeholder={copy.hostSheets.whatShouldWePlay}
          value={question}
          onChangeText={setQuestion}
          maxLength={QUESTION_MAX}
        />
        <Input
          label={copy.hostSheets.answersOnePerLine}
          placeholder={copy.hostSheets.keepTheDiscoGoing}
          multiline
          multilineHeight={90}
          value={answers}
          onChangeText={setAnswers}
          hint={copy.hostSheets.howManyAnswers(POLL_OPTIONS_MAX, options.length)}
          error={start.error ?? undefined}
        />
        <Button
          title={copy.hostSheets.startThePoll}
          size="lg"
          fullWidth
          disabled={!question.trim() || options.length < 2 || options.length > POLL_OPTIONS_MAX}
          loading={start.busy}
          onPress={() => start.run()}
        />
      </ScrollView>
    </Sheet>
  );
}
