import type { ComponentType } from "react";
import { CleanRoundsArt, CleanStreakArt, CreepInArt, DifferentMoveArt, DriveEveryWayArt, GentleStopArt, HappyLightsArt,
  MakeDeliveryArt, ParkTwiceArt, PerfectParkArt, PlayfulSpinArt, ReverseOnGoArt } from "./GuideArt";
import { CatchStarArt, CelebrateArt, ChangeCelebrationArt, FinishFacingUpArt, FirstDanceArt, FiveAndFiveArt, FiveCardDanceArt,
  GoAroundArt, HappyBothEndsArt, HappyEndArt, MakeGuessArt, ReachCakeArt, RemixArt, RightGuessArt, SwapActionArt, TwoRoutesArt,
  TwoSecretsArt, TwoSetsArt } from "./GuideCardArt";

type GuideStar = { title: string; text: string; Art: ComponentType };
export type GuidePage = {
  theme: "race" | "signal" | "garage" | "delivery"
    | "dance" | "remix" | "cake" | "guess" | "stars" | "rock";
  lead: string;
  /** First, second and bonus star. */
  stars: [GuideStar, GuideStar, GuideStar];
  plan: string[];
};

/** Mission pages in the ELXIE Star Guide's own words, by mission id. */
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
};
