import valley from "../assets/world/valley.jpg";
import valleyDusk from "../assets/world/valley_dusk.jpg";
import valleyNight from "../assets/world/valley_night.jpg";
import ridge from "../assets/world/ridge.jpg";
import lake from "../assets/world/lake.jpg";
import terrace from "../assets/world/terrace.jpg";
import sanctum from "../assets/world/sanctum.jpg";
import study from "../assets/world/study.jpg";
import type { DayPhase, Protocol } from "../lib/ipc";
import type { ParticleKind } from "./Particles";

// The world of the app: one valley and the places in it. Every screen stands in one of them.
export const PLATES = { valley, valleyDusk, valleyNight, ridge, lake, terrace, sanctum, study };
export type PlateName = keyof typeof PLATES;
export type Category = Protocol["category"];

// Where the small flames sit in each plate, in percent of the 16:9 image.
export const FLAMES: Partial<Record<PlateName, [number, number, number][]>> = {
  valley: [[13.5, 73, 5]],
  valleyDusk: [[13.5, 73, 6]],
  valleyNight: [[13.5, 73, 7]],
  sanctum: [[11, 86, 11], [90, 86, 11], [17, 76, 8], [82, 76, 8], [24, 71, 6], [76, 71, 6]],
  study: [[84, 85, 12]],
};

export const AMBIENCE: Record<PlateName, ParticleKind[]> = {
  valley: ["mist", "motes"],
  valleyDusk: ["mist", "fireflies"],
  valleyNight: ["mist", "fireflies"],
  ridge: ["mist", "motes"],
  lake: ["mist", "ripples", "fireflies"],
  terrace: ["mist", "needles", "fireflies"],
  sanctum: ["embers", "dust"],
  study: ["dust"],
};

export interface Realm {
  category: Category;
  plate: PlateName;
  place: string;
  title: string;
  line: string;
  // Where the place stands on the valley map, in percent of the 16:9 image.
  map: [number, number];
  // The label sits to the right of a place at the window's left edge.
  labelRight?: boolean;
}

export const REALMS: Realm[] = [
  { category: "Eye", plate: "ridge", place: "The Far Ridge", title: "Eyes", line: "Rest your eyes on something far away.", map: [33, 25] },
  { category: "Breath", plate: "lake", place: "The Lotus Lake", title: "Breath", line: "Slow your breathing with the lotus.", map: [47, 58] },
  { category: "Move", plate: "terrace", place: "The Cedar Terrace", title: "Movement", line: "Free your back, neck, wrists and shoulders.", map: [83, 56] },
  { category: "Meditation", plate: "sanctum", place: "The Lamp Sanctum", title: "Meditation", line: "Sit or lie down, and let the day go quiet.", map: [13.5, 72], labelRight: true },
];

export const realmOf = (c: Category) => REALMS.find((r) => r.category === c) ?? REALMS[0];

export function valleyFor(phase?: DayPhase): PlateName {
  if (phase === "Evening") return "valleyDusk";
  if (phase === "Night" || phase === "WindDown" || phase === "Predawn") return "valleyNight";
  return "valley";
}
