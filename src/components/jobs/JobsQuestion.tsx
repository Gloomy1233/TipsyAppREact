import React from "react";
import { View } from "react-native";
import { ListRow, Stepper } from "@/components/ui";
import { Question, type StepProps } from "@/components/create/Question";
import { copy } from "@/copy";
import { JOB_ICONS } from "@/constants/jobs";
import { shortTime } from "@/utils/datetime";
import { latestJob } from "@/utils/eventDraft";
import { JOB_KINDS } from "@/utils/night";

const QUARTER = 15;

/** Three small jobs a guest may take. Off unless the host wants a hand, and never at a paid party. */
export function JobsQuestion({ draft, set }: StepProps) {
  const latest = latestJob(draft);
  const jobs = draft.jobs ?? {};
  if (draft.entryType === "paid" || latest < 0) return null;
  return (
    <Question title={copy.jobs.wantAHand} note={copy.jobs.itHelpsPeople}>
      {JOB_KINDS.map((kind) => {
        const after = jobs[kind];
        return (
          <View key={kind}>
            <ListRow
              icon={JOB_ICONS[kind]}
              title={copy.jobs.name[kind]}
              subtitle={copy.jobs.about[kind]}
              switchValue={after !== undefined}
              onSwitchChange={(on) => {
                const { [kind]: _off, ...rest } = jobs;
                set({ jobs: on ? { ...rest, [kind]: 0 } : rest });
              }}
              className="px-0"
            />
            {after === undefined ? null : (
              <Stepper
                label={copy.jobs.startsAt(shortTime(draft.startsAt + after * 60_000))}
                value={Math.min(after, latest)}
                onChange={(minutes) => set({ jobs: { ...jobs, [kind]: minutes } })}
                min={0}
                max={latest}
                step={QUARTER}
              />
            )}
          </View>
        );
      })}
    </Question>
  );
}
