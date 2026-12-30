import React, { useMemo, useState } from "react";
import { Modal, PixelRatio, ScrollView, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Door, type DoorState } from "@/components/door/Door";
import { KnockButton } from "@/components/door/KnockButton";
import { NameKey } from "@/components/door/NameKey";
import { PartyDoor } from "@/components/door/PartyDoor";
import { YesDoor } from "@/components/door/YesDoor";
import { EventCard } from "@/components/events/EventCard";
import { Countdown } from "@/components/events/Countdown";
import { EventRow } from "@/components/events/EventRow";
import { GuestHouse } from "@/components/events/GuestHouse";
import { LocationPrivacyCard } from "@/components/events/LocationPrivacyCard";
import { PartyMap } from "@/components/events/PartyMap";
import { ICON_NAMES } from "@/components/icons/glyphs";
import { Icon, type IconName } from "@/components/icons/Icon";
import { EVENT_CATEGORIES } from "@/constants/events";
import { useKnockPlayer } from "@/hooks/useKnock";
import { AppError } from "@/services/errors";
import { buildDemoCity } from "@/services/api/seed";
import { PAINT_NAMES as PAINTS, paintClass, type LookName, type ThemeName } from "@/theme/palette";
import { ForceTheme, useTheme } from "@/theme/ThemeProvider";
import {
  AnimatedPressable,
  AppText,
  Avatar,
  AvatarGroup,
  Badge,
  BirthDateField,
  BottomBar,
  Button,
  Card,
  Chip,
  CountBadge,
  Dialog,
  DistanceSlider,
  EmptyState,
  EventCardSkeleton,
  Fact,
  Header,
  IconButton,
  Input,
  ListRow,
  LoadError,
  Loader,
  LongText,
  PickField,
  RowSkeleton,
  SectionHeading,
  SegmentedControl,
  Sheet,
  StepBar,
  Stepper,
  TabBar,
  Trait,
  useToast,
} from "@/components/ui";
import { cn } from "@/utils/cn";

const none = () => {};

function Block({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <View className="gap-3 px-5">
      <View>
        <AppText variant="heading">{title}</AppText>
        {note ? <AppText variant="caption">{note}</AppText> : null}
      </View>
      {children}
    </View>
  );
}
const Wrap = ({ children }: { children: React.ReactNode }) => (
  <View className="flex-row flex-wrap items-center gap-3">{children}</View>
);

/** One of each kind of party from the demo city, so what is hard is in here too. */
function useParties() {
  return useMemo(() => {
    const { events, users } = buildDemoCity();
    const byId = (id: string) => events.find((e) => e.id === id) ?? events[0];
    return {
      all: events.filter((e) => e.visibility === "public" && e.endsAt > Date.now()).slice(0, 24),
      live: byId("e_live_full"),
      plain: byId("e_first"),
      long: byId("e_long"),
      full: byId("e_full"),
      soon: byId("e_soon_karaoke"),
      any: byId("e_pool_sat"),
      people: users.filter((u) => u.avatarUrl).slice(0, 8).map((u) => ({ key: u.id, ...u })),
    };
  }, []);
}

function Color() {
  return (
    <>
      <Block title="Paints" note="The same by day and by night, and so is the ink on them.">
        {PAINTS.map((p) => (
          <View key={p} className="flex-row overflow-hidden rounded-sm">
            <View className={cn("flex-1 p-3", paintClass[p].fill)}>
              <AppText variant="bodyMedium" className="text-on-paint">
                {p}
              </AppText>
            </View>
            <View className={cn("flex-1 p-3", paintClass[p].wash)}>
              <AppText variant="bodyMedium" className={paintClass[p].mark}>
                {p}
              </AppText>
              <AppText variant="caption">wash and mark</AppText>
            </View>
          </View>
        ))}
      </Block>
      <Block title="Walls" note="Only these turn from day to night.">
        {(["bg-app", "bg-surface", "bg-elevated", "bg-sunken"] as const).map((wall) => (
          <View key={wall} className={cn("rounded-sm border border-line p-3", wall)}>
            <AppText variant="bodyMedium">{wall.slice(3)}</AppText>
            <AppText variant="caption">Dim: what goes with it</AppText>
            <AppText variant="micro">Faint: a hint</AppText>
            <AppText variant="caption" className="text-danger">
              Danger: can&apos;t be undone
            </AppText>
          </View>
        ))}
      </Block>
    </>
  );
}

function Type() {
  return (
    <Block title="Type" note={`Text size of this phone: ${PixelRatio.getFontScale().toFixed(2)}×`}>
      <AppText variant="hero">Rooftop disco till late</AppText>
      <AppText variant="title">Ταράτσα στο Παγκράτι</AppText>
      <AppText variant="heading">Doors open at 21:30</AppText>
      <AppText variant="subheading">Subheading: a row, a card</AppText>
      <AppText>Body: bring a jacket, it gets windy up here. Φέρε μπουφάν, φυσάει.</AppText>
      <AppText variant="caption">Caption: Koukaki, 1.2 km</AppText>
      <AppText variant="label">Label: above a field</AppText>
      <AppText variant="micro">Micro: 21:42</AppText>
    </Block>
  );
}

function Buttons() {
  const variants = ["primary", "live", "success", "secondary", "ghost", "danger"] as const;
  return (
    <>
      <Block title="Button" note="One coral button on a screen: the way in.">
        {variants.map((v) => (
          <View key={v} className="gap-2">
            <Button title={v} variant={v} icon={v === "danger" ? "remove" : "door"} onPress={none} />
            <Wrap>
              <Button title="Off" size="sm" variant={v} disabled onPress={none} />
              <Button title="Busy" size="sm" variant={v} loading onPress={none} />
              <Button title="Large" size="lg" variant={v} onPress={none} />
            </Wrap>
          </View>
        ))}
        <View className="flex-row overflow-hidden rounded-md bg-on-paint p-4">
          <Button title="On a photo" variant="glass" icon="camera" onPress={none} />
        </View>
      </Block>
      <Block title="Icon button">
        <Wrap>
          <IconButton icon="search" label="Search" onPress={none} />
          <IconButton icon="bell" label="Notifications" count={3} onPress={none} />
          <IconButton icon="filters" label="Filters, 12 on" badge={12} onPress={none} />
          <IconButton icon="close" label="Close" look="plain" onPress={none} />
          <IconButton icon="send" label="Send" look="paint" onPress={none} />
          <IconButton icon="edit" label="Edit" disabled onPress={none} />
          <IconButton icon="chats" label="Chat" loading onPress={none} />
          <CountBadge count={7} />
          <CountBadge count={120} />
          <Loader />
        </Wrap>
        <View className="flex-row gap-3 rounded-md bg-on-paint p-4">
          <IconButton icon="back" label="Back" look="glass" onPress={none} />
          <IconButton icon="flag" label="Report" look="glass" loading onPress={none} />
        </View>
      </Block>
    </>
  );
}

function Fields() {
  const [day, setDay] = useState(() => Date.now());
  const [text, setText] = useState("Dimitrakopoulou 88");
  const [picked, setPicked] = useState(["Techno"]);
  const [seg, setSeg] = useState("a");
  const [count, setCount] = useState(2);
  const [km, setKm] = useState(10);
  const [birth, setBirth] = useState<number | null>(null);
  return (
    <>
      <Block title="Input">
        <Input label="Street address" value={text} onChangeText={setText} hint="Only guests you approve see this" />
        <Input label="Empty" placeholder="Koukaki" />
        <Input label="Wrong" value="nick@" error="That email doesn't look right" />
        <Input label="Password" value="secret" password />
        <Input icon="search" accessibilityLabel="Search" placeholder="Parties, areas, tags" busy />
        <Input label="Off" value="Can't change this" editable={false} />
        <Input label="Long" placeholder="Vibe, plan, what to bring" multiline />
        <BirthDateField value={birth} onChange={setBirth} hint="Only your age is shown." />
      </Block>
      <Block title="Chip" note="To pick. What can't be tapped is a fact.">
        <Wrap>
          {(["Techno", "House", "Greek"] as const).map((l, i) => (
            <Chip
              key={l}
              label={l}
              icon={(["beat", "piano", "greek"] as const)[i]}
              selected={picked.includes(l)}
              onPress={() => setPicked((p) => (p.includes(l) ? p.filter((x) => x !== l) : [...p, l]))}
            />
          ))}
          <Chip label="Small" size="sm" onPress={none} />
          <Chip label="Off" disabled onPress={none} />
        </Wrap>
      </Block>
      <Block title="Steps, main action">
        <StepBar step={1} of={4} name="When and where" />
        <View className="-mx-5">
          <BottomBar note="Say where the party is">
            <Button title="Continue" size="lg" disabled className="flex-1" onPress={none} />
          </BottomBar>
        </View>
      </Block>
      <Block title="Choosing">
        <View className="flex-row gap-3">
          <PickField label="Day" mode="date" value={day} onChange={setDay} className="flex-[3]" />
          <PickField label="Doors open" mode="time" value={day} onChange={setDay} className="flex-[2]" />
        </View>
        <SegmentedControl
          value={seg}
          onChange={setSeg}
          options={[
            { value: "a", label: "List", icon: "list" },
            { value: "b", label: "Map", icon: "map" },
            { value: "c", label: "Neither" },
          ]}
        />
        <Stepper label="Friends" value={count} onChange={setCount} min={0} max={5} />
        <DistanceSlider valueKm={km} onChange={setKm} />
      </Block>
    </>
  );
}

function Rows() {
  const [on, setOn] = useState(true);
  const { people } = useParties();
  return (
    <>
      <Block title="Avatar" note="Circles are people, and only people.">
        <Wrap>
          <Avatar uri={null} name="Eleni K" size="xs" />
          <Avatar uri={null} name="Nikos V" size="sm" />
          <Avatar uri={people[0]?.avatarUrl} name="Maria" online />
          <Avatar uri={people[1]?.avatarUrl} name="Rania" size="lg" ring />
          <Avatar uri={people[2]?.avatarUrl} name="Petros" size="lg" ring ringSeen />
          <Avatar uri={null} name="Άρης Μ" size="xl" verified />
        </Wrap>
        <AvatarGroup people={people} total={42} />
        <AvatarGroup people={people.slice(0, 2)} size="xs" />
      </Block>
      <Block title="Badge" note="How something stands. Never a plain fact.">
        <Wrap>
          <Badge label="Live now" tone="live" />
          <Badge label="You're in" tone="success" icon="doorOpen" />
          <Badge label="Waiting for host" tone="warning" icon="knock" />
          <Badge label="Host" tone="brand" />
          <Badge label="2 new" tone="accent" />
          <Badge label="Nearby" tone="info" />
          <Badge label="Full" tone="neutral" icon="people" />
          <Badge label="Cancelled" tone="danger" icon="close" />
        </Wrap>
      </Block>
      <Block title="Heading, long text">
        <SectionHeading title="Your nights" action="See all" onAction={none} />
        <SectionHeading title="On now" icon="live" />
        <LongText>{"One line about the night. ".repeat(20)}</LongText>
      </Block>
      <Block title="Fact and trait">
        <Fact icon="calendar" title="Saturday, 2 January" detail="Sat 2 Jan, 21:00 to 03:00" />
        <Fact icon="people" title="24 of 40 going" right={<AvatarGroup people={people} total={24} max={3} />} />
        <Wrap>
          <Trait icon="disco" label="Dancefloor" />
          <Trait icon="drinks" label="Drinks" />
          <Trait icon="view" label="Great View" />
        </Wrap>
      </Block>
      <Block title="List row, card">
        <Card>
          <ListRow icon="edit" title="Edit profile" subtitle="Photo, bio, interests" chevron onPress={none} />
          <ListRow icon="show" title="Discoverable profile" switchValue={on} onSwitchChange={setOn} />
          <ListRow icon="bell" title="Saving" loading onPress={none} />
          <ListRow icon="lock" title="Off" disabled chevron onPress={none} />
          <ListRow icon="remove" title="Delete the album" danger onPress={none} />
        </Card>
        <Card elevated className="p-4">
          <AppText variant="subheading">This one floats</AppText>
          <AppText variant="caption">Only sheets, messages and cards on the map do.</AppText>
        </Card>
      </Block>
    </>
  );
}

function States() {
  const toast = useToast();
  const [sheet, setSheet] = useState(false);
  const [dialog, setDialog] = useState<null | "plain" | "danger">(null);
  const [tab, setTab] = useState("home");
  return (
    <>
      <Block title="Sheet, dialog, toast">
        <Button title="Open a sheet" variant="secondary" onPress={() => setSheet(true)} />
        <Button title="Ask something" variant="secondary" onPress={() => setDialog("plain")} />
        <Button title="Ask something that can't be undone" variant="secondary" onPress={() => setDialog("danger")} />
        <Wrap>
          <Button title="It worked" size="sm" variant="ghost" onPress={() => toast.show("success", "Address copied")} />
          <Button
            title="It didn't"
            size="sm"
            variant="ghost"
            onPress={() => toast.show("error", "Couldn't send your request", "Check your signal and try again.")}
          />
          <Button title="Good to know" size="sm" variant="ghost" onPress={() => toast.show("info", "Report sent")} />
        </Wrap>
        <Sheet visible={sheet} onClose={() => setSheet(false)} label="An example">
          <AppText variant="heading" className="mb-1">
            From the floor
          </AppText>
          <AppText variant="caption" className="mb-5">
            Flick it down, tap beside it, or go back.
          </AppText>
          <Button title="Close it" onPress={() => setSheet(false)} />
        </Sheet>
        <Dialog
          visible={dialog !== null}
          onClose={() => setDialog(null)}
          icon={dialog === "danger" ? "alert" : "knock"}
          title={dialog === "danger" ? "Cancel Neon Nights?" : "Take your request back?"}
          message={dialog === "danger" ? "24 guests will hear about it." : "You can always ask again."}
          confirmTitle={dialog === "danger" ? "Cancel the party" : "Take it back"}
          danger={dialog === "danger"}
          onConfirm={() => setDialog(null)}
          closeTitle={dialog === "danger" ? "Keep the party on" : "Keep waiting"}
        />
      </Block>
      <View className="overflow-hidden border-y border-line">
        <Header title="Header" subtitle="With a way back" right={<Button title="Add" size="sm" onPress={none} />} onBack={none} />
      </View>
      <View className="h-32">
        <TabBar
          active={tab}
          onSelect={setTab}
          onCreate={none}
          items={[
            { name: "home", label: "Home", icon: "home" },
            { name: "explore", label: "Explore", icon: "explore" },
            { name: "chats", label: "Chats", icon: "chats", count: 4 },
            { name: "profile", label: "Profile", icon: "person" },
          ]}
        />
      </View>
      <Block title="Loading">
        <EventCardSkeleton />
        <RowSkeleton />
      </Block>
      <Block title="Nothing, and nothing because it failed">
        <EmptyState
          icon="ticket"
          title="No plans yet"
          message="Ask for a spot at a party and it shows up here."
          actionTitle="Explore parties"
          onAction={none}
        />
        <LoadError error={new AppError("Check your connection and try again.", "offline")} onRetry={none} />
        <LoadError error={new Error("x")} onRetry={none} />
      </Block>
    </>
  );
}

function Icons() {
  const [played, setPlayed] = useState<Partial<Record<IconName, number>>>({});
  return (
    <Block title={`Icons, ${ICON_NAMES.length}`} note="An ink line and one patch of paint. Tap to see them move.">
      <View className="flex-row flex-wrap">
        {ICON_NAMES.map((name) => (
          <AnimatedPressable
            key={name}
            accessibilityLabel={name}
            onPress={() => setPlayed((p) => ({ ...p, [name]: (p[name] ?? 0) + 1 }))}
            className="h-[76px] w-1/5 items-center justify-center gap-1"
          >
            <Icon name={name} size={30} play={played[name] ?? 0} />
            <AppText variant="micro" numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {name}
            </AppText>
          </AnimatedPressable>
        ))}
      </View>
      <View className="flex-row flex-wrap gap-2">
        {PAINTS.map((p, i) => (
          <View key={p} className={cn("rounded-sm p-3", paintClass[p].fill)}>
            <Icon name={EVENT_CATEGORIES[i + 4].icon} size={28} onPaint />
          </View>
        ))}
      </View>
    </Block>
  );
}

const DOORS: { state: DoorState; words: string }[] = [
  { state: "closed", words: "Closed" },
  { state: "ajar", words: "You knocked" },
  { state: "open", words: "You're in" },
  { state: "dark", words: "Over" },
];

function Doors() {
  const [at, setAt] = useState(0);
  const [knocks, setKnocks] = useState(0);
  const { any, live, plain } = useParties();
  const [again, setAgain] = useState(0);
  const [turning, setTurning] = useState(false);
  return (
    <>
      <Block title="Door" note="What the whole app is about: may I come in?">
        <View className="flex-row justify-between">
          {DOORS.map((d) => (
            <View key={d.state} className="items-center gap-2">
              <Door state={d.state} size={64} label={d.words} />
              <AppText variant="caption">{d.words}</AppText>
            </View>
          ))}
        </View>
        <View className="items-center gap-4 rounded-lg bg-pool-soft pt-6">
          <Door
            state={DOORS[at].state}
            paint="pool"
            size={110}
            knock={knocks}
            sign={<Icon name="pool" size={42} onPaint={DOORS[at].state !== "dark"} />}
          />
        </View>
        <Wrap>
          <Button title="Knock" size="sm" icon="knock" onPress={() => setKnocks((n) => n + 1)} />
          {DOORS.map((d, i) => (
            <Button key={d.state} title={d.state} size="sm" variant="secondary" onPress={() => setAt(i)} />
          ))}
        </Wrap>
        <View className="flex-row flex-wrap gap-2">
          {EVENT_CATEGORIES.map((c) => (
            <Door key={c.id} size={48} paint={c.paint} sign={<Icon name={c.icon} size={20} onPaint />} />
          ))}
        </View>
      </Block>
      <Knocks />
      <Block title="Party door" note="Swings open once its photo is here. Without one it stays shut.">
        <View key={again} className="flex-row items-end justify-between">
          <PartyDoor category={any.category} coverUrl={any.coverUrl} width={104} height={150} swings />
          <PartyDoor category={live.category} coverUrl={live.coverUrl} width={104} height={150} live swings />
          <PartyDoor category={plain.category} coverUrl={null} width={104} height={150} />
        </View>
        <Button title="Again" size="sm" variant="ghost" icon="retry" className="self-start" onPress={() => setAgain((n) => n + 1)} />
      </Block>
      <Block title="Address" note="Hidden, asked, open, over.">
        <Address event={any} />
        <LocationPrivacyCard event={{ ...any, status: "ended" }} isInside={false} onRetry={none} />
        <LocationPrivacyCard event={any} isInside onRetry={none} />
      </Block>
      <Block title="Key" note="Not cut yet, cut, and turned: in, and once around.">
        <NameKey name="Alex" cut={false} />
        <NameKey name="Konstantinos-Alexandros" cut />
        <View className="flex-row items-center justify-between">
          <NameKey name="Alex" cut turning={turning} />
          <Button title={turning ? "Back" : "Turn"} size="sm" variant="ghost" onPress={() => setTurning((t) => !t)} />
        </View>
      </Block>
    </>
  );
}

const KNOCKS = {
  One: [],
  Eight: [110, 110, 110, 110, 110, 110, 110],
  Slow: [900, 900, 900],
  Longest: [60, 60, 180, 2000, 120, 120, 1400],
};

const OneKnock = ({ name, knock }: { name: string; knock: number[] }) => (
  <KnockButton knock={knock} name={name} paint="pool" player={useKnockPlayer()} />
);

function Knocks() {
  const { any } = useParties();
  const [yes, setYes] = useState<number[] | null | undefined>(undefined);
  return (
    <Block title="Knock" note="Tap to feel it. Then the yes, with a knock and without.">
      {Object.entries(KNOCKS).map(([name, knock]) => (
        <OneKnock key={name} knock={knock} name={name} />
      ))}
      <Wrap>
        <Button title="A yes" size="sm" variant="secondary" onPress={() => setYes([350, 175, 175, 350])} />
        <Button title="Without a knock" size="sm" variant="secondary" onPress={() => setYes(null)} />
      </Wrap>
      <Modal visible={yes !== undefined} transparent statusBarTranslucent navigationBarTranslucent>
        <YesDoor event={any} knock={yes} onDone={() => setYes(undefined)} />
      </Modal>
    </Block>
  );
}

function Address({ event }: { event: ReturnType<typeof useParties>["any"] }) {
  const [step, setStep] = useState(0);
  const open = { ...event, location: { ...event.location, address: "Archelaou 17, Pangrati" } };
  return (
    <>
      <LocationPrivacyCard event={step === 2 ? open : event} isInside={step === 2} pending={step === 1} onRetry={none} />
      <Button
        title={["Knock", "Let them in", "Start again"][step]}
        size="sm"
        variant="secondary"
        className="self-start"
        onPress={() => setStep((s) => (s + 1) % 3)}
      />
    </>
  );
}

function Parties() {
  const { live, plain, long, full, soon, any, all, people } = useParties();
  return (
    <>
      <Block title="Map" note="Tap a door. Tap it again to go in.">
        <View className="h-[440px] overflow-hidden rounded-lg">
          <PartyMap events={all} center={live.location.approx} />
        </View>
      </Block>
      <Block title="Event card">
        {[live, soon, long, full, plain].map((e) => (
          <EventCard key={e.id} event={e} />
        ))}
      </Block>
      <Block title="Countdown, guests">
        <Countdown startsAt={any.startsAt} paint="pool" />
        <Countdown startsAt={soon.startsAt} paint="rose" />
        <GuestHouse event={any} guests={people} over={false} note="3 waiting for you" />
        <GuestHouse event={plain} guests={[]} over={false} />
        <GuestHouse event={full} guests={people} over={false} />
      </Block>
      <Block title="Event row">
        {[live, long, plain].map((e) => (
          <EventRow key={e.id} event={e} right={<Badge label="3 waiting" tone="warning" />} />
        ))}
      </Block>
    </>
  );
}

const PAGES = {
  color: Color,
  type: Type,
  buttons: Buttons,
  fields: Fields,
  rows: Rows,
  states: States,
  icons: Icons,
  doors: Doors,
  parties: Parties,
};
type Page = keyof typeof PAGES;
type Start = { page?: Page; theme?: ThemeName; look?: LookName };

/**
 * Every component in every state, in both looks, by day and by night. Only in
 * development: `exp://…/--/gallery`, or `gallery?page=doors&theme=dark&look=neon`.
 */
export function Gallery() {
  const start = useLocalSearchParams<Start>();
  // A new link starts over, also when the gallery is already open.
  return <Pages key={`${start.page} ${start.theme} ${start.look}`} {...start} />;
}

function Pages(start: Start) {
  const { theme, look: chosen } = useTheme();
  const [look, setLook] = useState<LookName>(start.look ?? chosen);
  const [name, setName] = useState<ThemeName>(start.theme ?? theme);
  const [page, setPage] = useState<Page>(start.page && start.page in PAGES ? start.page : "color");
  const insets = useSafeAreaInsets();
  const Content = PAGES[page];
  return (
    <ForceTheme name={name} look={look}>
      <StatusBar style={name === "dark" ? "light" : "dark"} />
      <View className="gap-3 border-b border-line bg-app pb-3" style={{ paddingTop: insets.top + 6 }}>
        <View className="flex-row items-center gap-3 px-5">
          <SegmentedControl
            className="flex-1"
            value={look}
            onChange={setLook}
            options={[
              { value: "pastel", label: "Pastel", icon: "brush" },
              { value: "neon", label: "Neon", icon: "neon" },
            ]}
          />
          <SegmentedControl
            className="flex-1"
            value={name}
            onChange={setName}
            options={[
              { value: "light", label: "Day", icon: "sun" },
              { value: "dark", label: "Night", icon: "moon" },
            ]}
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 px-5">
          {(Object.keys(PAGES) as Page[]).map((p) => (
            <Chip key={p} label={p} size="sm" selected={p === page} onPress={() => setPage(p)} />
          ))}
        </ScrollView>
      </View>
      <ScrollView key={page} contentContainerClassName="gap-9 pb-24 pt-5" keyboardShouldPersistTaps="handled">
        <Content />
      </ScrollView>
    </ForceTheme>
  );
}
