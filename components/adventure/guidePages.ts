import type { ComponentType } from "react";
import { CleanRoundsArt, CleanStreakArt, CreepInArt, DifferentMoveArt, DriveEveryWayArt, GentleStopArt, HappyLightsArt,
  MakeDeliveryArt, ParkTwiceArt, PerfectParkArt, PlayfulSpinArt, ReverseOnGoArt } from "./GuideArt";

type GuideStar = { title: string; text: string; Art: ComponentType };
export type GuidePage = {
  theme: "race" | "signal" | "garage" | "delivery";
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
};
