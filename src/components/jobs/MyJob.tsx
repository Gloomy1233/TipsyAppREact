import React, { useState } from "react";
import { View } from "react-native";
import { AppText, Button, useToast } from "@/components/ui";
import { Icon } from "@/components/icons/Icon";
import { copy } from "@/copy";
import { JOB_ICONS } from "@/constants/jobs";
import { useAction } from "@/hooks/useAction";
import { useNow } from "@/hooks/useNow";
import { useOnline } from "@/hooks/useOnline";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import { useLaterStore } from "@/store/laterStore";
import type { EventRequest, JobKind, TipsyEvent } from "@/types/models";
import { freeJobs, jobTimes } from "@/utils/night";
import { jobHours, JobPicker } from "./JobPicker";

/** For a guest who is in: the job they have, the one they offered, or what is still free. */
export function MyJob({ event, request }: { event: TipsyEvent; request: EventRequest }) {
  const userId = useMyUserId();
  const online = useOnline();
  const toast = useToast();
  const host = event.host.displayName.split(" ")[0]!;
  const [pick, setPick] = useState<JobKind | null>(null);
  const dropping = useLaterStore((s) => s.waiting.some((w) => w.kind === "dropJob" && w.eventId === event.id && w.userId === userId));
  const times = request.job ? jobTimes(event, request.job) : null;
  const now = useNow(times?.endsAt ?? 0);

  const drop = useAction(
    async () => {
      if (!online) return useLaterStore.getState().keep({ kind: "dropJob", eventId: event.id, userId: userId! });
      await getApi().offerJob(event.id, userId!, null);
      toast.show("info", copy.jobs.noProblem, copy.jobs.stillOnTheList);
    },
    { title: copy.jobs.couldntSave },
  );
  const offer = useAction(
    async () => {
      await getApi().offerJob(event.id, userId!, pick);
      setPick(null);
      toast.show("success", copy.jobs.youOffered(host));
    },
    { title: copy.jobs.couldntSave },
  );

  if (request.job && times) {
    if (now >= times.endsAt) return null;
    return (
      <View className="gap-3 rounded-lg bg-sunken p-4">
        <View className="flex-row items-center gap-3">
          <Icon name={JOB_ICONS[request.job]} size={28} />
          <View className="flex-1">
            <AppText variant="subheading">{request.jobGiven ? copy.jobs.yours[request.job] : copy.jobs.offered(copy.jobs.name[request.job])}</AppText>
            <AppText variant="caption">
              {dropping ? copy.jobs.wellTell(host) : request.jobGiven ? jobHours(event, request.job) : copy.jobs.hostDecides(host)}
            </AppText>
          </View>
        </View>
        {dropping ? null : (
          <Button title={request.jobGiven ? copy.jobs.iCantDoIt : copy.jobs.takeTheOfferBack} variant="secondary" size="sm" className="self-start" loading={drop.busy} onPress={() => drop.run()} />
        )}
      </View>
    );
  }
  const free = freeJobs(event).filter((kind) => jobTimes(event, kind)!.endsAt > now);
  if (free.length === 0) return null;
  return (
    <View className="gap-3">
      <View className="gap-1">
        <AppText variant="heading">{copy.jobs.stillFree}</AppText>
        <AppText variant="caption">{copy.jobs.aReasonToTalk}</AppText>
      </View>
      <JobPicker event={event} value={pick} onChange={setPick} />
      {pick ? <Button title={copy.jobs.offerIt} size="sm" className="self-start" loading={offer.busy} onPress={() => offer.run()} /> : null}
    </View>
  );
}
