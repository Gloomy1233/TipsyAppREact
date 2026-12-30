import React from "react";
import { View } from "react-native";
import { Chip } from "@/components/ui";
import { copy } from "@/copy";
import { JOB_ICONS } from "@/constants/jobs";
import type { JobKind, TipsyEvent } from "@/types/models";
import { eventHours } from "@/utils/datetime";
import { freeJobs, jobTimes } from "@/utils/night";

export const jobHours = (event: TipsyEvent, kind: JobKind): string => {
  const times = jobTimes(event, kind);
  return times ? eventHours(times.startsAt, times.endsAt, event.timezone) : "";
};

/** One of the jobs that are still free, or none. */
export function JobPicker({ event, value, onChange }: { event: TipsyEvent; value: JobKind | null; onChange: (job: JobKind | null) => void }) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {freeJobs(event).map((kind) => (
        <Chip
          key={kind}
          icon={JOB_ICONS[kind]}
          label={copy.jobs.chip(copy.jobs.name[kind], jobHours(event, kind))}
          selected={value === kind}
          onPress={() => onChange(value === kind ? null : kind)}
        />
      ))}
    </View>
  );
}
