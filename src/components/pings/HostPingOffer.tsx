import React from "react";
import { Dialog } from "@/components/ui";
import { usePingOffer } from "@/hooks/usePings";
import { copy } from "@/copy";

/** After a host's first party went up. Guests are asked in `JoinSheet`. */
export function HostPingOffer() {
  const { open, tell, later } = usePingOffer("host");
  return (
    <Dialog
      visible={open}
      onClose={later}
      icon="bell"
      title={copy.pings.knowWhenSomeoneKnocks}
      message={copy.pings.theFirstOneAtOnce}
      confirmTitle={copy.pings.tellMe}
      onConfirm={() => tell.run()}
      loading={tell.busy}
      error={tell.error}
      closeTitle={copy.pings.illCheckMyself}
    />
  );
}
