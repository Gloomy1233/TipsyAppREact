import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { ExplainSheet, TOPICS, type Topic } from "@/components/explain/Explain";
import { AppText, Header, ListRow, RowGroup } from "@/components/ui";
import { copy } from "@/copy";

const GROUPS: { title: string; topics: Topic[] }[] = [
  { title: copy.explain.gettingIn, topics: ["ask", "knock", "address", "codes", "jobs"] },
  { title: copy.explain.onTheNight, topics: ["downstairs", "live", "games", "ending"] },
  { title: copy.explain.around, topics: ["stories", "pings", "neighbours"] },
];

/** How Tipsy works: every feature, what it is for and whether you have to. */
export default function Guide() {
  const [topic, setTopic] = useState<Topic>("ask");
  const [open, setOpen] = useState(false);
  return (
    <View className="flex-1 bg-app">
      <Header title={copy.explain.howTipsyWorks} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="gap-8 px-5 pb-16 pt-2">
        <AppText className="text-ink-dim">{copy.explain.inShort}</AppText>
        {GROUPS.map((group) => (
          <RowGroup key={group.title} title={group.title}>
            {group.topics.map((t) => (
              <ListRow
                key={t}
                icon={TOPICS[t].icon}
                title={copy.explain.topics[t].title}
                subtitle={`${copy.explain.need[TOPICS[t].need]}. ${copy.explain.topics[t].short}`}
                chevron
                onPress={() => {
                  setTopic(t);
                  setOpen(true);
                }}
              />
            ))}
          </RowGroup>
        ))}
      </ScrollView>
      <ExplainSheet topic={topic} visible={open} onClose={() => setOpen(false)} />
    </View>
  );
}
