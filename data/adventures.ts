import type { MissionProfile, MissionView } from "../lib/ble/missionSync";

// Preview content from the ELXIE Companion App prototype. Progress comes from the robot.
export type Mission = {
  id: string;
  name: string;
  type: "drive" | "cards" | "sense" | "rule" | "track" | "speed";
  where: "robot" | "cards" | "app";
  challenge?: boolean;
  say: string;
  job: string;
  materials: string[];
  steps?: string[];
  hints: string[];
  /** What earns the second star. Unset until the mission's rule is agreed. */
  another?: string;
  bonus: string;
  learn: string;
};

export type Chapter = {
  number: number;
  title: string;
  theme: string;
  description: string;
  milestone: string;
  missions: Mission[];
};

export const chapters: Chapter[] = [
  {
    number: 1, title: "Hello, ELXIE!", theme: "Driving and control",
    description: "Drive ELXIE with the remote, start and stop, park and deliver.", milestone: "Feed Me!",
    missions: [
      {
        id: "1.1", name: "Zoom Zoom", type: "drive", where: "robot",
        say: "Let's drive! Push the joystick and I'll go.",
        job: "Drive ELXIE forward, back, left and right. Let go of the joystick to stop.",
        materials: ["Remote"],
        steps: ["Pick up the remote", "Push the joystick a little, then more: ELXIE goes faster", "Let go: ELXIE stops"],
        hints: ["Try a small push first.", "Follow the arrow on the remote.", "Watch ELXIE do one short drive and stop."],
        another: "Play again and start with a different move",
        bonus: "Do the playful spin",
        learn: "Push further to go faster. Let go to stop.",
      },
      {
        id: "1.2", name: "Go & Stop", type: "drive", where: "robot",
        say: "Watch my lights! Drive on GO. Stop on STOP!",
        job: "ELXIE shows GO or STOP. Drive on GO, and stop in time on STOP. 5 rounds.",
        materials: ["Remote"],
        steps: ["Watch ELXIE's lights", "GO (arrow): drive", "STOP (hand): let go of the joystick fast"],
        hints: ["Watch the lights before you move.", "Move only when you see the GO arrow.", "Watch one full round."],
        another: "Drive backward on a GO, then stop in time",
        bonus: "3 rounds in a row with no miss",
        learn: "Robots and drivers follow signals.",
      },
      {
        id: "1.3", name: "Park in the Garage", type: "drive", where: "robot",
        say: "I need a garage. A shoebox is perfect!",
        job: "Drive ELXIE into a garage, like a shoebox, without bumping the back.",
        materials: ["Remote", "A shoebox"],
        steps: ["Make a garage from a shoebox", "Line ELXIE up in front of it", "Drive in slowly and stop before the back"],
        hints: ["Look at the garage opening.", "Face the opening before you drive.", "See where to start."],
        another: "Creep in with 3 small pushes, letting go between them",
        bonus: "Park twice",
        learn: "Slow and careful wins.",
      },
      {
        id: "1.4", name: "Special Delivery", type: "drive", where: "robot", challenge: true,
        say: "Can I carry something? Put a paper cup on my back!",
        job: "Carry a light paper cup slowly to the target. Watch what the cup does when ELXIE stops.",
        materials: ["Remote", "A light paper cup"],
        steps: ["Put a light paper cup on ELXIE", "Drive slowly to the target", "Stop, and watch the cup"],
        hints: ["Find the start mark.", "Drive slowly near the end.", "Watch a full delivery."],
        another: "Stop when the happy lights play, then finish the delivery",
        bonus: "A gentle stop",
        learn: "When ELXIE stops, the cup wants to keep going. That's inertia.",
      },
    ],
  },
  {
    number: 2, title: "Card Magic", theme: "Instructions and order",
    description: "Feed cards to ELXIE and watch your plan come to life.", milestone: "Your cards become blocks",
    missions: [
      {
        id: "2.1", name: "Dance Party", type: "cards", where: "cards",
        say: "Give me three cards and I'll dance!",
        job: "Pick three cards, like spin, beep and happy. Feed them in, then press Go.",
        materials: ["Programming cards", "Program strip"],
        hints: ["Try another move.", "Check the order of your cards.", "Watch a short example dance."],
        another: "Swap a card in your 3-card dance for a different one",
        bonus: "Use 5 cards",
        learn: "A program is a list of steps, done in order.",
      },
      {
        id: "2.2", name: "Mix It Up", type: "cards", where: "cards",
        say: "What if we change the order?",
        job: "Change the order of your dance and watch what changes. If a card is wrong, fix it with Oops.",
        materials: ["Programming cards", "Program strip"],
        hints: ["Change one part.", "Move one card to a new place.", "Watch an example remix."],
        another: "Use 5 cards in your dance and in your remix",
        bonus: "Make 2 different dances",
        learn: "Order matters. Oops fixes the last step.",
      },
      {
        id: "2.3", name: "Find the Cake", type: "cards", where: "cards",
        say: "I can smell cake! How many crossings away is it?",
        job: "Count the crossings on the mat, then use cards to reach the cake.",
        materials: ["Play mat", "Programming cards"],
        hints: ["Look at the cake.", "Trace the way with your finger.", "Watch a short route to a different place."],
        another: "Use just one happy-face card, at the very end",
        bonus: "Put a happy-face card at the start and the end",
        learn: "Counting tells you how far to go.",
      },
      {
        id: "2.4", name: "Guess Where!", type: "cards", where: "cards",
        say: "I have a secret program. Where will I stop?",
        job: "Put your token where you think ELXIE will stop. Then press Go. Pat ELXIE's head if your guess was right.",
        materials: ["Play mat", "A token"],
        hints: ["Look at the first card.", "Follow each arrow with your finger.", "Watch how to guess a different program."],
        another: "Guess right once",
        bonus: "Guess 2 different programs",
        learn: "Reading a program tells you what will happen.",
      },
      {
        id: "2.5", name: "Catch the Star", type: "cards", where: "cards",
        say: "The star is around the corner!",
        job: "Add a turn to reach the star.",
        materials: ["Play mat", "Programming cards"],
        hints: ["Find the star.", "Trace the route and spot the corner.", "Watch how a turn works from a different start."],
        another: "Finish on the star facing up the mat",
        bonus: "Reach it by a second route",
        learn: "Turns change where you face.",
      },
      {
        id: "2.6", name: "Dodge the Rock", type: "cards", where: "cards", challenge: true,
        say: "A rock is in my way! Can you plan around it?",
        job: "Plan a route around the rock and stop on square 11. Don't drive onto the rock!",
        materials: ["Play mat", "Programming cards"],
        hints: ["Find a way around.", "Trace a safe route.", "Watch a route around a different rock."],
        another: "Add beep, happy or spin as your last card",
        bonus: "Do it again with a different ending: beep, happy or spin",
        learn: "Your cards are code. The app shows them as blocks.",
      },
    ],
  },
  {
    number: 3, title: "ELXIE Can See!", theme: "Senses and rules",
    description: "Meet Bat Ears and teach ELXIE what to do when it notices something.", milestone: "Open the sealed envelope",
    missions: [
      {
        id: "3.1", name: "Peekaboo!", type: "sense", where: "robot",
        say: "I have Bat Ears! Put something in front of me.",
        job: "ELXIE rolls slowly. Put your hand in front of its Bat Ears and see what happens.",
        materials: ["Your hand or a toy"],
        steps: ["ELXIE rolls forward slowly", "Put your hand in front of the Bat Ears", "ELXIE stops. Do it 3 times"],
        hints: ["Try again, a bit closer.", "Put your hand right in front.", "See where to hold your hand."],
        bonus: "Use 2 different objects",
        learn: "ELXIE has a sense. Bat Ears notice things in front.",
      },
      {
        id: "3.2", name: "Freeze!", type: "sense", where: "robot",
        say: "Red light, green light! I'm the player.",
        job: "Your hand in front of Bat Ears is a red light: ELXIE freezes. Hand away: ELXIE moves. 6 rounds.",
        materials: ["Your hand"],
        steps: ["Hand in front: red light, ELXIE freezes", "Hand away: green light, ELXIE moves", "Play 6 rounds"],
        hints: ["Watch ELXIE.", "Show your hand for red light.", "Watch one round."],
        bonus: "Play 2 games in a row",
        learn: "Bat Ears send a tiny sound and listen for the echo, like a bat.",
      },
      {
        id: "3.3", name: "Teach ELXIE to Stop", type: "rule", where: "app",
        say: "Can you teach me a rule?",
        job: "Build a rule: if something is in front, then stop. Send it to ELXIE and try it.",
        materials: ["App", "Your hand or a toy"],
        hints: ["What should ELXIE notice?", "Choose the Bat Ears block.", "See a different rule: if touched, then wiggle."],
        bonus: "Trigger it with 2 objects",
        learn: "A rule says: if this happens, then do that.",
      },
      {
        id: "3.4", name: "Silly Rules", type: "rule", where: "app",
        say: "Stopping is boring. What else could I do?",
        job: "Change what ELXIE does: beep, a face or a spin. Compare it with stop.",
        materials: ["App", "Your hand or a toy"],
        hints: ["Keep the first part.", "Change the action.", "See a different example rule."],
        bonus: "Try 3 different actions",
        learn: "Change the THEN part and ELXIE behaves differently.",
      },
      {
        id: "3.5", name: "Treasure Guard", type: "rule", where: "app", challenge: true,
        say: "I'll guard your treasure!",
        job: "Put a toy near ELXIE. Make a rule so ELXIE reacts when something comes near.",
        materials: ["App", "A toy treasure"],
        hints: ["Move the treasure closer.", "Check your rule.", "See a guard with a different trigger."],
        bonus: "Guard for 1 minute",
        learn: "You designed how a robot behaves.",
      },
    ],
  },
  {
    number: 4, title: "Road Builders", theme: "Tracks and speed",
    description: "Build roads with tape and find out how fast ELXIE can safely go.", milestone: "ELXIE Licence",
    missions: [
      {
        id: "4.1", name: "Follow the Line", type: "track", where: "robot",
        say: "I can feel lines with sensors under my tummy!",
        job: "Put ELXIE on the printed line and watch it follow. Lift it off: it shows it's lost.",
        materials: ["Play mat (track side)"],
        steps: ["Put ELXIE on the line on the mat", "Watch it follow", "Lift it off the line: lost face"],
        hints: ["Find the start.", "Line ELXIE up with the line.", "See the starting position."],
        bonus: "Restart from 2 different spots",
        learn: "Sensors underneath see dark and light. Bright sunlight can confuse them.",
      },
      {
        id: "4.2", name: "Round and Round", type: "track", where: "robot",
        say: "Round and round I go!",
        job: "Watch ELXIE ride the printed circle all the way round.",
        materials: ["Play mat (circle)"],
        steps: ["Put ELXIE on the circle", "Let it ride", "One full lap!"],
        hints: ["Look at the start arrow.", "Line ELXIE up.", "See the correct position."],
        bonus: "3 laps",
        learn: "Following a path keeps ELXIE on track.",
      },
      {
        id: "4.3", name: "Build a Road", type: "track", where: "robot",
        say: "Build me a road!",
        job: "Build a curved road with black tape and the guide dots. ELXIE drives to the finish pad.",
        materials: ["Black tape", "Road template", "Finish pad"],
        steps: ["Peel tape along the guide dots", "Put the finish pad at the end", "Put ELXIE at the start"],
        hints: ["Check the road.", "Look for gaps and tight turns.", "See one working road."],
        bonus: "A longer road (joined paper)",
        learn: "Builders measure and plan.",
      },
      {
        id: "4.4", name: "Road Repair", type: "track", where: "robot",
        say: "Oh no, I'm lost! Can you fix my road?",
        job: "This road has a curve that's too tight or a gap that's too big. ELXIE gets lost. Fix it!",
        materials: ["Repair template", "Black tape", "Finish pad"],
        steps: ["Watch where ELXIE gets lost", "Fix the gap or the tight curve", "Try again to the finish"],
        hints: ["Watch where ELXIE stops.", "Check the gap and the curve.", "See a fixed section."],
        bonus: "Fix it 2 different ways",
        learn: "Engineers fix real problems.",
      },
      {
        id: "4.5", name: "Too Fast!", type: "speed", where: "robot",
        say: "Faster, faster! But can I stay on?",
        job: "Use speed cards to make ELXIE faster until it leaves the circle. Then find the fastest speed that still works.",
        materials: ["Speed cards", "Big circle"],
        hints: ["Try a smaller change.", "Go back one speed.", "See a working speed."],
        bonus: "Find the fastest working speed",
        learn: "Faster is harder to control.",
      },
      {
        id: "4.6", name: "Twisty Turn", type: "speed", where: "robot",
        say: "This circle is smaller. Will the same speed work?",
        job: "Try the small circle. Does your speed from the big circle still work?",
        materials: ["Speed cards", "Small circle"],
        hints: ["The turn is smaller.", "Try a slower speed.", "See a successful test."],
        bonus: "Complete it at 2 different speeds",
        learn: "Tight turns need slower speeds.",
      },
      {
        id: "4.7", name: "My Road Trip", type: "track", where: "robot", challenge: true,
        say: "Design my road trip!",
        job: "Design your own road inside the limits and let ELXIE drive it from start to finish.",
        materials: ["Black tape", "Chart paper", "Finish pad"],
        steps: ["Draw your road idea", "Build it with tape inside the limits", "ELXIE drives from start to finish pad"],
        hints: ["Check your road.", "Follow the road limits.", "See one working example."],
        bonus: "A road with 3 curves",
        learn: "You can create, not just follow.",
      },
    ],
  },
];

export const trailStops = [
  { id: null, name: "Wake up", chapter: chapters[0] },
  ...chapters.flatMap(chapter => [
    ...chapter.missions.map(({ id, name }) => ({ id, name, chapter })),
    { id: null, name: chapter.milestone, chapter },
  ]),
];

export const missionCount = chapters.reduce((total, chapter) => total + chapter.missions.length, 0);
export const locationLabel = { robot: "On ELXIE", cards: "Cards + ELXIE", app: "App + ELXIE" };

export function findPreview(id: string) {
  const chapter = chapters.find(item => String(item.number) === id.split(".")[0]);
  if (!chapter) return null;
  if (String(chapter.number) === id) return { chapter };
  const mission = chapter.missions.find(item => item.id === id);
  return mission ? { chapter, mission } : null;
}

export function missionProfileForExplorer(view: MissionView | null, robotId?: string, profileId?: string) {
  if (!robotId || !profileId || view?.robotId !== robotId) return undefined;
  return view.profiles.find(profile => profile.profileId === profileId);
}

function firstUnfinishedStop(scores: ReadonlyMap<string, number>) {
  const unfinished = trailStops.findIndex(stop => stop.id !== null && (scores.get(stop.id) ?? 0) === 0);
  return unfinished === -1 ? trailStops.length - 1 : unfinished;
}

export function sequentiallyUnlockedAdventures(profile: MissionProfile) {
  const scores = new Map(profile.missions.map(mission => [mission.missionId, mission.bestStars]));
  const openStops = trailStops.slice(0, firstUnfinishedStop(scores) + 1);
  return [...new Set(openStops.map(stop => stop.chapter.number))];
}

export function adventureProgress(profile?: MissionProfile, simulation?: readonly number[]) {
  const simulated = !profile && simulation !== undefined;
  const scores = new Map(profile?.missions.map(mission => [mission.missionId, mission.bestStars]));
  // Older firmware opened entire chapters. Robot-confirmed scores determine today's
  // sequence, while the saved scores also remain visible beyond a missing prerequisite.
  const frontier = firstUnfinishedStop(scores);
  const stops = trailStops.map((stop, index): number | undefined => {
    if (index === 0) return 0; // Wake up is available before its touch interaction ships.
    if (simulated) {
      if (!stop.id && (simulation[index - 1] ?? 0) > 0) return 0;
      return simulation[index];
    }
    if (index > frontier) return undefined;
    return stop.id ? scores.get(stop.id) ?? 0 : 0;
  });
  const current = simulated ? stops.findLastIndex(score => score !== undefined) : frontier;
  return { stops, current, simulated, journal: journalProgress(profile || simulated ? stops : undefined, scores) };
}

// Trail positions include Wake up and milestones. Only scored missions earn stamps.
export function journalProgress(trail: readonly (number | undefined)[] | undefined, recorded?: ReadonlyMap<string, number>) {
  if (!trail) return undefined;
  const scores = new Map<string, number>();
  const unlocked = new Set<string>();
  const stampsByChapter = new Map<number, number>();
  let stamps = 0;
  let stars = 0;
  trailStops.forEach((stop, index) => {
    if (!stop.id) return;
    const available = trail[index];
    if (available !== undefined) unlocked.add(stop.id);
    const score = available ?? recorded?.get(stop.id);
    if (score === undefined || (available === undefined && score === 0)) return;
    scores.set(stop.id, score);
    stars += score;
    if (score > 0) {
      stamps++;
      const chapter = stop.chapter.number;
      stampsByChapter.set(chapter, (stampsByChapter.get(chapter) ?? 0) + 1);
    }
  });
  return { scores, unlocked, stampsByChapter, stamps, stars };
}
