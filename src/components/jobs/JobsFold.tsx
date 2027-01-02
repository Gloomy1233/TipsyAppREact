import React from "react";
import { View } from "react-native";
import { AppText, Fold, ListRow, Stepper } from "@/components/ui";
import type { StepProps } from "@/components/create/Question";
import { copy } from "@/copy";
import { JOB_ICONS } from "@/constants/jobs";
import { shortTime } from "@/utils/datetime";
import { jobsOf, latestJob } from "@/utils/eventDraft";
import { JOB_KINDS } from "@/utils/night";

const QUARTER = 15;
const words = copy.jobs;

/**
 * Three small jobs a guest may take. Nobody has to open this. Where there
 * can't be any, it says why: a question that vanishes looks like a mistake.
 */
export function JobsFold({ draft, set }: StepProps) {
  const latest = latestJob(draft);
  const jobs = draft.jobs ?? {};
  const shown = jobsOf(draft);
  const clock = (after: number) => shortTime(draft.startsAt + after * 60_000);
  const wanted = JOB_KINDS.filter((kind) => shown[kind] !== undefined);
  const why = draft.entryType === "paid" ? words.notIfTheyPay : latest < 0 ? words.notThisLate : null;
  const explained = draft.entryType === "paid" ? words.whyNotIfTheyPay : latest < 0 ? words.whyNotThisLate : words.whatItIs;
  return (
    <Fold
      icon="people"
      title={words.wantAHand}
      summary={why ?? (wanted.length ? wanted.map((kind) => words.from(words.short[kind], clock(shown[kind]!))).join(", ") : words.optionalHelp)}
    >
      <AppText variant="caption">{explained}</AppText>
      {why
        ? null
        : JOB_KINDS.map((kind) => {
            const after = jobs[kind];
            return (
              <View key={kind}>
                <ListRow
                  icon={JOB_ICONS[kind]}
                  title={words.name[kind]}
                  subtitle={words.about[kind]}
                  switchValue={after !== undefined}
                  onSwitchChange={(on) => {
                    const { [kind]: _off, ...rest } = jobs;
                    set({ jobs: on ? { ...rest, [kind]: 0 } : rest });
                  }}
                  className="px-0"
                />
                {after === undefined ? null : (
                  <View className="mb-2 flex-row flex-wrap items-center justify-between gap-2 pl-[38px]">
                    <AppText variant="captionMedium">{words.startsAt}</AppText>
                    <Stepper
                      label={`${words.name[kind]}, ${words.startsAt}`}
                      value={Math.min(after, latest)}
                      format={clock}
                      onChange={(minutes) => set({ jobs: { ...jobs, [kind]: minutes } })}
                      min={0}
                      max={latest}
                      step={QUARTER}
                    />
                  </View>
                )}
              </View>
            );
          })}
    </Fold>
  );
}
