// Tiny event bus between the composer, the "start from this idea" buttons
// and the waitlist form (all client islands on the same page).

export const PREFILL = "briquebrique:prefill"; // fill the composer with an idea
export const RESERVE = "briquebrique:reserve"; // hand an idea to the waitlist form

export type IdeaDetail = { idea: string };

export function emit(name: string, detail: IdeaDetail) {
  window.dispatchEvent(new CustomEvent<IdeaDetail>(name, { detail }));
}
