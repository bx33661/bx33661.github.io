import type { PlateDriver } from "@/interactive/catalog/registry";
import { heroAdam, heroSGD } from "./model";

export const xAt = (t: number) => 60 + 33 * t;
export const yAt = (w: number) => +(154 - 193 * w).toFixed(3);
export const pathAt = (values: number[], step: number) =>
  "M" +
  values
    .slice(0, step + 1)
    .map((v, i) => xAt(i) + "," + yAt(v))
    .join("L");

export const drawCover: PlateDriver = (card) => (step) => {
  for (const [key, values] of [
    ["sgd", heroSGD],
    ["adam", heroAdam],
  ] as const) {
    card.querySelectorAll(`[data-trail="${key}"]`).forEach((el) => el.setAttribute("d", pathAt(values, step)));
    card
      .querySelector(`[data-pin="${key}"]`)
      ?.setAttribute("transform", `translate(${xAt(step)} ${yAt(values[step])})`);
  }
  return `Adam · θ = ${heroAdam[step].toFixed(2)}`;
};
