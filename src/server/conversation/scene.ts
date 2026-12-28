// A visit changes the exchange, not just the wording of a final question.
// See docs/conversation-design.md. Only the partner receives the direction.
type Visit<Goals extends string[]> = { goals: Goals; direction: string };
export type Scene<Goals extends string[]> = {
  setting: string;
  setup: string;
  start: string[];
  visits: [Visit<Goals>, Visit<Goals>, Visit<Goals>];
  finish: string[];
  written?: boolean;
};
