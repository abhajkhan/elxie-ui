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
  /** What earns the second star. */
  another: string;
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
        job: "ELXIE rolls slowly. Pop your hand in front of its Bat Ears and it stops. Take your hand away and it rolls on.",
        materials: ["Your hand and a book, or any 2 different things"],
        steps: ["ELXIE rolls along slowly", "Put your hand in front: ELXIE stops", "Take your hand away: ELXIE rolls on"],
        hints: ["Hold your hand 10–20 cm away.", "Put your hand right in front of the Bat Ears.", "Let ELXIE start rolling before you show your hand."],
        another: "Keep something in front for 3 seconds, then take it away",
        bonus: "Use 2 different things",
        learn: "ELXIE has a sense. Bat Ears notice things in front.",
      },
      {
        id: "3.2", name: "Freeze!", type: "sense", where: "robot",
        say: "Red light, green light! I'm the player.",
        job: "Your hand in front of Bat Ears is a red light: ELXIE freezes. Hand away: ELXIE moves. Get 5 of 6 rounds right.",
        materials: ["Your hand"],
        steps: ["ELXIE rolls forward and backward: green light", "Hand in front: red light, ELXIE freezes", "Hand away: green light. 6 rounds make a game"],
        hints: ["Put your hand in while ELXIE is moving.", "Hold your hand 10–20 cm away.", "Keep your hand still until ELXIE has frozen."],
        another: "Win a game with a freeze while ELXIE rolls backward",
        bonus: "Win 2 games in a row",
        learn: "Bat Ears send a tiny sound and listen for the echo, like a bat.",
      },
      {
        id: "3.3", name: "Teach ELXIE to Stop", type: "rule", where: "robot",
        say: "Can you teach me a rule?",
        job: "Make a rule in the app or on ELXIE’s screen: IF a thing is in front, THEN STOP. Send it and try it out.",
        materials: ["App or remote", "Your hand and a book, or any 2 different things"],
        steps: ["Start the mission on ELXIE. The app opens it too", "Pick a THEN command and send it. ELXIE rolls", "Put your hand in front and watch what it does", "Change the rule and try again. On the remote: stick to pick, A to send, B to change"],
        hints: ["Pick STOP to win stars.", "Hold your hand 10–20 cm away.", "BACK, HAPPY, BEEP, FACE and SPIN are just for fun here."],
        another: "Pick STOP again and make it work in a second run",
        bonus: "Stop ELXIE with a different thing",
        learn: "A rule says: if this happens, then do that.",
      },
      {
        id: "3.4", name: "Silly Rules", type: "rule", where: "robot",
        say: "I’m in a story! What should I do next?",
        job: "ELXIE shows you a scene. Pick the THEN command that fits, then act the scene out in front of ELXIE.",
        materials: ["App or remote", "Your hand or a toy"],
        steps: ["ELXIE shows you a scene", "Pick the THEN command that fits and send it", "Act out the scene. For a clear road, keep the way empty", "See if your idea works"],
        hints: ["What would you do if you were ELXIE?", "Wrong idea? You can try the same scene again.", "A clear road needs GO, with nothing in front."],
        another: "Solve one scene again with a different good answer",
        bonus: "Solve 3 scenes in a row on the first try",
        learn: "A good rule fits what is happening.",
      },
      {
        id: "3.5", name: "Treasure Guard", type: "rule", where: "robot", challenge: true,
        say: "I'll guard your treasure!",
        job: "Put a toy behind ELXIE. Pick what ELXIE does when somebody comes close, then get caught 3 times.",
        materials: ["App or remote", "A favourite toy"],
        steps: ["Put a toy behind ELXIE", "Pick STOP, BEEP, FACE or SPIN and send it", "Reach in front of ELXIE. It catches you", "Move back, then try again"],
        hints: ["Reach in from the front.", "Move right back before you try again.", "The clock on ELXIE’s screen shows how long this guard has lasted."],
        another: "Do 2 guards with different commands, 3 catches in each",
        bonus: "Keep one guard going for 1 minute",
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
        job: "Put ELXIE on a black line and pat its head. It follows the line. Lift it up: it says it’s lost.",
        materials: ["Black tape", "A light floor"],
        steps: ["Put ELXIE on the line", "Pat its head. It follows the line", "Lift it straight up: “I’m lost!”"],
        hints: ["Press the tape down flat.", "Line ELXIE up with the line.", "Play indoors, away from bright sun."],
        another: "Stop ELXIE with your hand, then pat it to go on for 5 seconds",
        bonus: "Do another 15-second run from a different spot",
        learn: "Sensors underneath see dark and light. Bright sunlight can confuse them.",
      },
      {
        id: "4.2", name: "Round and Round", type: "track", where: "robot",
        say: "Round and round I go!",
        job: "Put ELXIE on the big circle road, pat its head and watch it go all the way round.",
        materials: ["A big circle road"],
        steps: ["Put ELXIE on the big circle, about 10 cm behind the start line", "Pat its head. Off it goes!", "Press B once to stop it"],
        hints: ["Tape a start line across the road, 10 cm long.", "Line ELXIE up with the road.", "Make the circle smooth, with no gaps.", "Turn ELXIE around to go the other way."],
        another: "Do one lap in each direction",
        bonus: "3 laps in one run",
        learn: "Following a path keeps ELXIE on track.",
      },
      {
        id: "4.3", name: "Build a Road", type: "track", where: "robot",
        say: "Build me a road!",
        job: "Tape your own road on a light floor, with a black finish pad at the end. ELXIE drives to the pad.",
        materials: ["Black tape", "A light floor", "Finish pad"],
        steps: ["Tape a road on a light floor", "Put the black finish pad at the end", "Put ELXIE at the start. Pat its head", "ELXIE stops on the pad"],
        hints: ["Press the tape down flat.", "Look for gaps.", "Make smooth, gentle bends."],
        another: "Reach the pad on a road with a curve",
        bonus: "Finish a road that takes 1½ times as long as your first",
        learn: "Builders measure and plan.",
      },
      {
        id: "4.4", name: "Road Repair", type: "track", where: "robot",
        say: "Oh no, I'm lost! Can you fix my road?",
        job: "Leave a gap in your road. ELXIE gets lost there. Fix the road so ELXIE can reach the finish pad.",
        materials: ["Black tape", "A light floor", "Finish pad"],
        steps: ["Leave a gap in your road", "Pat ELXIE’s head. It gets lost at the gap", "Fix the road with tape", "Go again from the start. Reach the pad"],
        hints: ["Watch where ELXIE stops.", "Fill the gap, or move the road pieces together.", "Always start from the same place."],
        another: "Fix a road with 2 breaks, one at a time",
        bonus: "Do another repair in a new way",
        learn: "Engineers fix real problems.",
      },
      {
        id: "4.5", name: "Too Fast!", type: "speed", where: "robot",
        say: "Faster, faster! But can I stay on?",
        job: "Pick a speed with the joystick. Find out when ELXIE is too fast to stay on the big circle, then slow it down.",
        materials: ["Remote", "A big circle road"],
        steps: ["Put ELXIE on the big circle, about 10 cm behind the start line", "Pat its head. It drives one lap to learn the circle", "ELXIE asks “Medium curve?” Pat for yes, or change it with the stick", "Pick a speed with the stick. Pat its head. Does it stay on?", "Put it back and try another speed"],
        hints: ["Start with Slow.", "Go up one speed at a time.", "Too fast? Go back one speed.", "Use a circle about 58 cm across.", "Tape a start line across the road, 10 cm long.", "Play on the floor, never on a table."],
        another: "Do a lap, then go faster until ELXIE leaves the road",
        bonus: "Do a lap one speed below the one that failed",
        learn: "Faster is harder to control.",
      },
      {
        id: "4.6", name: "Twisty Turn", type: "speed", where: "robot",
        say: "This circle is smaller. Will the same speed work?",
        job: "Try the small circle. Find a speed that is too fast for the tight turn, then one that works.",
        materials: ["Remote", "A small circle road"],
        steps: ["Put ELXIE on the small circle, about 10 cm behind the start line", "Pat its head. It drives one lap to learn the circle", "ELXIE asks “Tight curve?” Pat for yes, or change it with the stick", "Pick a speed with the stick. Pat its head. Does it stay on?", "Put it back and try another speed"],
        hints: ["The turn is tighter here.", "Try a slower speed.", "Turn ELXIE around to go the other way.", "Use a circle about 30 cm across.", "Tape a start line across the road, 10 cm long.", "Play on the floor, never on a table."],
        another: "Do one lap in each direction",
        bonus: "Do laps at 2 different speeds, or a Slow lap after Fast and Medium both fail",
        learn: "Tight turns need slower speeds.",
      },
      {
        id: "4.7", name: "My Road Trip", type: "track", where: "robot", challenge: true,
        say: "Design my road trip!",
        job: "Plan and tape your own road, with a finish pad at the end. ELXIE drives it from start to finish.",
        materials: ["Black tape", "A light floor", "Finish pad"],
        steps: ["Plan and tape your own road", "Put the black finish pad at the end", "Put ELXIE at the start. Pat its head", "Reach the pad to finish your trip"],
        hints: ["Press the tape down flat.", "Make smooth, gentle bends.", "Make each curve a quarter turn, with a straight bit after it.", "Count your curves before you start."],
        another: "Stop at a toll gate, pat to pay and drive on to the finish",
        bonus: "Finish a road with 3 curves",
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
