import type { ComponentType } from "react";
import { CleanRoundsArt, CleanStreakArt, CreepInArt, DifferentMoveArt, DriveEveryWayArt, GentleStopArt, HappyLightsArt,
  MakeDeliveryArt, ParkTwiceArt, PerfectParkArt, PlayfulSpinArt, ReverseOnGoArt } from "./GuideArt";
import { CatchStarArt, CelebrateArt, ChangeCelebrationArt, FinishFacingUpArt, FirstDanceArt, FiveAndFiveArt, FiveCardDanceArt,
  GoAroundArt, HappyBothEndsArt, HappyEndArt, MakeGuessArt, ReachCakeArt, RemixArt, RightGuessArt, SwapActionArt, TwoRoutesArt,
  TwoSecretsArt, TwoSetsArt } from "./GuideCardArt";
import { BendRoadArt, DifferentFixArt, DifferentSpotArt, DoubleTroubleArt, EachWayArt, FixItArt, FollowThenLostArt, GoodSpeedsArt,
  JustRightArt, LongerRoadArt, OneLapArt, ReachFinishArt, RoadTripArt, RoadblockArt, SmallEachWayArt, ThreeCurvesArt,
  ThreeLapsArt, TightTurnArt, TollGateArt, TooFastArt, WorkUpArt } from "./GuideRoadArt";
import { AnotherIdeaArt, DifferentThingArt, FreezeBackwardArt, GuardMinuteArt, LongPeekabooArt, NewPlanArt,
  QuickThinkerArt, StopAgainArt, StopRuleArt, StoryArt, ThreeCatchesArt, ThreeSurprisesArt, TwoGamesArt,
  TwoThingsArt, WinGameArt } from "./GuideSenseArt";

type GuideStar = { title: string; text: string; Art: ComponentType };
export type GuidePage = {
  theme: "race" | "signal" | "garage" | "delivery"
    | "dance" | "remix" | "cake" | "guess" | "stars" | "rock"
    | "echo" | "freeze" | "teach" | "story" | "treasure"
    | "line" | "circle" | "build" | "repair" | "fast" | "twisty" | "trip";
  lead: string;
  /** First, second and bonus star. */
  stars: [GuideStar, GuideStar, GuideStar];
  plan: string[];
  watchOut?: string;
};

/** Mission pages in the ELXIE Star Guides' own words, by mission id. ELXIE's firmware judges the stars. */
export const guidePages: Partial<Record<string, GuidePage>> = {
  "1.1": {
    theme: "race",
    lead: "Take the remote and drive ELXIE every way it can go.",
    stars: [
      { title: "Drive every way", Art: DriveEveryWayArt,
        text: "Go Forward, Backward, Left and Right in any order. Then let go of the joystick to stop." },
      { title: "Start with a different move", Art: DifferentMoveArt,
        text: "Finish another run. Begin it with a different move from the first move of your first win." },
      { title: "Playful spin", Art: PlayfulSpinArt,
        text: "Do a full spin on the spot before the mission finishes." },
    ],
    plan: [
      "Start with Forward. Finish the mission.",
      "Play again. Start with Backward.",
      "Spin on the spot, then finish your moves and stop.",
    ],
  },
  "1.2": {
    theme: "signal",
    lead: "Watch the signal. Move on GO and let go on STOP.",
    stars: [
      { title: "Five clean rounds", Art: CleanRoundsArt,
        text: "Move on GO and stop in time on STOP. Do it five times." },
      { title: "Reverse on GO", Art: ReverseOnGoArt,
        text: "In one of your clean rounds, drive Backward on GO. Then stop in time." },
      { title: "Clean streak", Art: CleanStreakArt,
        text: "Clear three rounds in a row in the same attempt." },
    ],
    plan: [
      "Clear three rounds in a row.",
      "Go Backward on one of those GO signals.",
      "Keep playing until you have five clean rounds.",
    ],
  },
  "1.3": {
    theme: "garage",
    lead: "Roll in gently and stop close to the back wall.",
    stars: [
      { title: "Perfect park", Art: PerfectParkArt,
        text: "Drive in forward. Stop 5–10 cm from the back wall without a bump. Hold still for 3 seconds." },
      { title: "Creep into place", Art: CreepInArt,
        text: "Near the wall, use at least three small forward pushes. Let go between pushes, then park cleanly." },
      { title: "Park twice", Art: ParkTwiceArt,
        text: "After a clean park, leave the garage. Drive back in and park cleanly again in the same attempt." },
    ],
    plan: [
      "Creep in with three small pushes.",
      "Hold still for 3 seconds.",
      "Drive out, then park cleanly again.",
    ],
  },
  "1.4": {
    theme: "delivery",
    lead: "Carry your delivery all the way to the finish.",
    stars: [
      { title: "Make the delivery", Art: MakeDeliveryArt,
        text: "Drive the whole delivery distance. Come to a full stop at the finish." },
      { title: "Stop for the Happy lights", Art: HappyLightsArt,
        text: "Happy lights play partway there. Let go and stop fully, then carry on and finish the delivery." },
      { title: "Gentle stop", Art: GentleStopArt,
        text: "Ease off the joystick near the finish, so ELXIE slows down gently before it stops." },
    ],
    plan: [
      "Drive towards the finish.",
      "See the Happy lights? Stop, then carry on.",
      "Slow down little by little into the last stop.",
    ],
  },
  "2.1": {
    theme: "dance",
    lead: "Use action cards to make ELXIE dance.",
    stars: [
      { title: "First dance", Art: FirstDanceArt,
        text: "Run a dance with at least three action cards, all the way to the end." },
      { title: "Swap an action", Art: SwapActionArt,
        text: "Change at least one action from your first three-card dance. Only changing the order does not count." },
      { title: "Five-card dance", Art: FiveCardDanceArt,
        text: "Run a dance that fills all five action slots." },
    ],
    plan: [
      "Run Spin, Beep, Happy.",
      "Run Spin, Beep, Beep.",
      "Run five cards, such as Spin, Beep, Happy, Beep, Spin.",
    ],
  },
  "2.2": {
    theme: "remix",
    lead: "Same cards, new order. What will ELXIE do now?",
    stars: [
      { title: "Make a remix", Art: RemixArt,
        text: "Run two or more cards. Run the same cards in a new order. Use OOPS at least once." },
      { title: "Five and five", Art: FiveAndFiveArt,
        text: "Make a remix where both the first run and the remix use five action cards." },
      { title: "Mix two card sets", Art: TwoSetsArt,
        text: "Remix two different sets of cards in the same attempt." },
    ],
    plan: [
      "Run Beep, Happy, Spin, Beep, Happy. Scan OOPS, then CLEAR.",
      "Run Happy, Beep, Spin, Happy, Beep. Then CLEAR.",
      "Stay in the mission. Run Beep, Spin. CLEAR. Run Spin, Beep.",
    ],
  },
  "2.3": {
    theme: "cake",
    lead: "There is cake on square 2. Can ELXIE get there?",
    stars: [
      { title: "Reach the cake", Art: ReachCakeArt,
        text: "Finish on square 2." },
      { title: "Happy at the end", Art: HappyEndArt,
        text: "Finish on the cake with just one Happy card, and make it the last action." },
      { title: "Happy at both ends", Art: HappyBothEndsArt,
        text: "Finish on the cake with Happy as the first action and the last action." },
    ],
    plan: [
      "Run Forward, Forward, Forward, Happy.",
      "Put ELXIE back on square 14, facing up.",
      "Run Happy, Forward, Forward, Forward, Happy.",
    ],
  },
  "2.4": {
    theme: "guess",
    lead: "ELXIE has a secret program. Where will it stop?",
    stars: [
      { title: "Make a guess", Art: MakeGuessArt,
        text: "Run a secret program, then tell ELXIE if you guessed right. A miss still earns this star." },
      { title: "One right guess", Art: RightGuessArt,
        text: "Put your token on a square and scan GO. If ELXIE stops there, pat its head within 8 seconds." },
      { title: "Two different secrets", Art: TwoSecretsArt,
        text: "Guess right on a different secret program in the same attempt. It may stop on the same square." },
    ],
    plan: [
      "Place your token before every GO.",
      "Guessed right? Pat ELXIE’s head.",
      "Missed? Keep playing. A new secret comes next.",
    ],
  },
  "2.5": {
    theme: "stars",
    lead: "A star is waiting on square 5. Turn to reach it.",
    stars: [
      { title: "Catch it", Art: CatchStarArt,
        text: "Finish on square 5 using at least one turn." },
      { title: "Finish facing up", Art: FinishFacingUpArt,
        text: "Reach square 5 and finish facing up the mat, the same way you started." },
      { title: "Find another route", Art: TwoRoutesArt,
        text: "Reach square 5 by two different routes in the same attempt." },
    ],
    plan: [
      "Run Left, Forward, Right, Forward, Forward.",
      "Put ELXIE back on square 14, facing up.",
      "Stay in the mission. Run Forward, Forward, Left, Forward.",
    ],
  },
  "2.6": {
    theme: "rock",
    lead: "Get to square 11, and stay off the rock on square 10.",
    stars: [
      { title: "Go around", Art: GoAroundArt,
        text: "Reach square 11 without going onto square 10." },
      { title: "Celebrate at the target", Art: CelebrateArt,
        text: "Add Beep, Happy or Spin as the fifth action, after ELXIE reaches square 11." },
      { title: "Change the celebration", Art: ChangeCelebrationArt,
        text: "On a later try, win with a different celebration from the one that earned your second star." },
    ],
    plan: [
      "Run Right, Forward, Left, Forward, Beep.",
      "Put ELXIE back on square 14, facing up.",
      "Run the same route with Happy or Spin at the end.",
    ],
  },
  "3.1": {
    theme: "echo",
    lead: "Pop your hand in front of ELXIE. Surprise!",
    stars: [
      { title: "Three surprises", Art: ThreeSurprisesArt,
        text: "Make ELXIE stop for you 3 times." },
      { title: "Long peekaboo", Art: LongPeekabooArt,
        text: "In one peekaboo, keep something in front for 3 seconds. Then take it away." },
      { title: "Two different things", Art: TwoThingsArt,
        text: "Use 2 different things. When ELXIE asks, pat its head for yes." },
    ],
    plan: [
      "Show your hand. Count 3 slow seconds, then take it away.",
      "Show your hand again. Take it away.",
      "Show a book. ELXIE asks its question. Pat its head for yes.",
    ],
    watchOut: "Show your hand 10–20 cm away. Do the long one on the 1st or 2nd peekaboo, before ELXIE asks its question.",
  },
  "3.2": {
    theme: "freeze",
    lead: "Your hand is the red light. Can you make ELXIE freeze?",
    stars: [
      { title: "Win a game", Art: WinGameArt,
        text: "A game has 6 rounds. Get at least 5 right." },
      { title: "Catch it going backward", Art: FreezeBackwardArt,
        text: "Win a game with at least one good freeze while ELXIE rolls backward." },
      { title: "Two wins in a row", Art: TwoGamesArt,
        text: "Win 2 games, one straight after the other." },
    ],
    plan: [
      "Start game 1. Freeze ELXIE once while it rolls backward.",
      "Get at least 5 of the 6 rounds right. You win!",
      "Keep playing. Win game 2 straight away.",
    ],
    watchOut: "Put your hand in while ELXIE is moving. The backward freeze only counts if you win that game.",
  },
  "3.3": {
    theme: "teach",
    lead: "You make the rule. ELXIE follows it.",
    stars: [
      { title: "Your rule works", Art: StopRuleArt,
        text: "Pick STOP. Put your hand in front. ELXIE stops!" },
      { title: "Choose STOP again", Art: StopAgainArt,
        text: "Pick STOP and make it work in 2 separate runs." },
      { title: "A different thing", Art: DifferentThingArt,
        text: "Stop ELXIE with a different thing. When it asks, pat its head for yes." },
    ],
    plan: [
      "Pick STOP and send it. Stop ELXIE with your hand. Choose Change rule (B on the remote).",
      "Pick STOP again and send it. Stop ELXIE with a book.",
      "ELXIE asks “A different thing?” Pat its head for yes.",
    ],
    watchOut: "Do both STOP runs before you say yes. If ELXIE asks too soon, say no (B on the remote). The other commands are just for fun here.",
  },
  "3.4": {
    theme: "story",
    lead: "ELXIE is in a story. What should it do next?",
    stars: [
      { title: "Finish the story", Art: StoryArt,
        text: "Solve 3 different scenes. You can try again if one goes wrong." },
      { title: "Another idea", Art: AnotherIdeaArt,
        text: "Solve one scene again with a different good answer. Pat when ELXIE asks." },
      { title: "Quick thinker", Art: QuickThinkerArt,
        text: "Solve 3 scenes in a row. Get each one right on the first try." },
    ],
    plan: [
      "“A monster!” Pick BACK. Act it out. Solved!",
      "“Another idea?” Pat its head. Pick SPIN. Act it out again.",
      "“Rock ahead.” Pick STOP. Act it out. First try!",
      "“A friend!” Pick HAPPY. Act it out. First try!",
    ],
    watchOut: "The scenes come in a different order each time. Say yes to “Another idea?” before you solve 3 in a row. “Clear road” has only one good answer.",
  },
  "3.5": {
    theme: "treasure",
    lead: "ELXIE guards your toy. Who dares to come close?",
    stars: [
      { title: "Three catches", Art: ThreeCatchesArt,
        text: "Get caught 3 times in one guard." },
      { title: "New guard plan", Art: NewPlanArt,
        text: "Do 2 guards with different commands. Get 3 catches in each one." },
      { title: "Guard for 1 minute", Art: GuardMinuteArt,
        text: "Keep one guard going for 1 minute, with at least 3 catches." },
    ],
    plan: [
      "Guard 1: pick STOP. Get caught 3 times.",
      "Choose Change rule (B on the remote) before the clock says 1:00.",
      "Guard 2: pick BEEP. Get caught 3 times.",
      "Keep guard 2 going until the clock says 1:00.",
    ],
    watchOut: "Change the plan before your first guard reaches 1:00. The bonus star ends the mission.",
  },
  "4.1": {
    theme: "line",
    lead: "ELXIE can follow a black line all by itself.",
    stars: [
      { title: "Follow, then get lost", Art: FollowThenLostArt,
        text: "ELXIE follows the line for 15 seconds. End a run with “I’m lost!”" },
      { title: "Roadblock!", Art: RoadblockArt,
        text: "Put your hand in front to stop ELXIE. Take it away and pat its head. ELXIE follows for 5 more seconds." },
      { title: "A different spot", Art: DifferentSpotArt,
        text: "Do another 15-second run from a different spot. Then pat its head for yes." },
    ],
    plan: [
      "Let ELXIE follow for 15 seconds. Lift it up. “I’m lost!”",
      "Put it back and pat. Hand in front: stop! Hand away, pat, 5 more seconds.",
      "Start from a new spot. Follow for 15 seconds. Pat its head for yes.",
    ],
    watchOut: "Do the roadblock before you say yes to “A different spot?” The bonus star ends the mission.",
  },
  "4.2": {
    theme: "circle",
    lead: "Send ELXIE around the circle road.",
    stars: [
      { title: "One full lap", Art: OneLapArt,
        text: "Go all the way around once, in one run." },
      { title: "The other way round", Art: EachWayArt,
        text: "Do one lap in each direction." },
      { title: "Three laps", Art: ThreeLapsArt,
        text: "Go around 3 times in one run, with no stops." },
    ],
    plan: [
      "Do 1 lap. Press B once to stop.",
      "Turn ELXIE around and pat its head. Lap 1 this way wins your second star.",
      "Do not stop! Keep going until lap 3.",
    ],
    watchOut: "Turn ELXIE around before lap 3. The bonus star ends the mission.",
  },
  "4.3": {
    theme: "build",
    lead: "Tape a road. Can ELXIE reach the finish?",
    stars: [
      { title: "Reach the finish", Art: ReachFinishArt,
        text: "ELXIE drives along your road and reaches the finish pad." },
      { title: "Bend the road", Art: BendRoadArt,
        text: "Reach the pad on a road with at least one curve." },
      { title: "A longer road", Art: LongerRoadArt,
        text: "Finish again later. This road must take at least 1½ times as long as your first." },
    ],
    plan: [
      "Make a short, straight road. Reach the pad.",
      "Add a curve. Reach the pad again.",
      "Make the road more than twice as long. Reach the pad!",
    ],
    watchOut: "Keep your first road short. Then it is easy to make a longer one. Count the seconds to check.",
  },
  "4.4": {
    theme: "repair",
    lead: "Uh-oh, the road is broken! Can you fix it?",
    stars: [
      { title: "Fix it", Art: FixItArt,
        text: "ELXIE gets lost. You fix the road. Then ELXIE reaches the pad." },
      { title: "Double trouble", Art: DoubleTroubleArt,
        text: "Fix a road with 2 breaks, one at a time. Get further on run 2. Then finish!" },
      { title: "A different fix", Art: DifferentFixArt,
        text: "Do another repair in a new way. Then pat its head for yes." },
    ],
    plan: [
      "Make 2 gaps. ELXIE gets lost at gap 1. Fill it.",
      "Go again. ELXIE gets lost at gap 2. Fill it. Go again and finish!",
      "Make a new gap. ELXIE gets lost. Move the road pieces together.",
      "Go again and finish. Pat its head for yes.",
    ],
    watchOut: "Always start from the same place. Then ELXIE can tell that it got further.",
  },
  "4.5": {
    theme: "fast",
    lead: "How fast can ELXIE go on the big circle?",
    stars: [
      { title: "Too fast, then slower", Art: TooFastArt,
        text: "ELXIE leaves the road at one speed. Then it does a lap at a lower speed." },
      { title: "Work your way up", Art: WorkUpArt,
        text: "Do a lap. Then pick a faster speed. Go up until ELXIE leaves the road." },
      { title: "Just right", Art: JustRightArt,
        text: "Do a lap at the speed just below one that failed." },
    ],
    plan: [
      "Slow: do a lap.",
      "Medium: do a lap.",
      "Fast: ELXIE leaves the road!",
      "Medium: do one more lap.",
    ],
    watchOut: "The learning lap wins no stars. If Medium is too fast, do your last lap at Slow. The mission ends when you have all 3 stars. To stop sooner, win your first star, then press B to save.",
  },
  "4.6": {
    theme: "twisty",
    lead: "A small circle has a tighter turn. Take care!",
    stars: [
      { title: "Too fast, then slower", Art: TightTurnArt,
        text: "ELXIE leaves the road at one speed. Then it does a lap at a lower speed." },
      { title: "The other way round", Art: SmallEachWayArt,
        text: "Do one lap in each direction, at a speed that works. The 2 speeds can be different." },
      { title: "Find the good speeds", Art: GoodSpeedsArt,
        text: "Do laps at 2 different speeds. Or see Fast and Medium both leave the road, then do a Slow lap." },
    ],
    plan: [
      "Fast: ELXIE leaves the road!",
      "Medium: try it. Does ELXIE stay on?",
      "Slow: do a lap.",
      "Turn ELXIE around. Slow: do a lap this way.",
    ],
    watchOut: "Does ELXIE leave the road at Medium too? That is fine. The plan still works. The mission ends when you have all 3 stars. To stop sooner, win your first star, then press B to save.",
  },
  "4.7": {
    theme: "trip",
    lead: "The biggest challenge! Design your very own road.",
    stars: [
      { title: "Finish your trip", Art: RoadTripArt,
        text: "ELXIE drives your own road and reaches the finish pad." },
      { title: "Toll gate", Art: TollGateArt,
        text: "On the way, put your hand in front to stop ELXIE. Pat its head to pay. It drives on to the finish." },
      { title: "Three curves", Art: ThreeCurvesArt,
        text: "Reach the pad on a road with 3 or more curves. Curves before and after the toll gate count together." },
    ],
    plan: [
      "Build a road with 3 quarter-turn curves and a finish pad.",
      "Pat to start. On the way, put your hand in front.",
      "Hand away. Pat its head to pay. ELXIE drives on.",
      "Reach the pad. You win your ELXIE Licence!",
    ],
    watchOut: "Put a straight bit between your curves. Missed a star? Drive again. The mission ends when you have all 3 stars. To stop sooner, win your first star, then press B to save.",
  },
};
