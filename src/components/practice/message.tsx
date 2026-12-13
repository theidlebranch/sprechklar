import type { ReactNode } from "react";

type Props = {
  speaker: "partner" | "learner";
  text: string;
  drafting?: boolean;
  children?: ReactNode;
};

export function Message({ speaker, text, drafting, children }: Props) {
  return (
    <li data-speaker={speaker}>
      <strong>{speaker === "learner" ? "You" : "Partner"}</strong>
      {drafting && <small role="status">Drafting…</small>}
      <p lang="de">{text}</p>
      {children}
    </li>
  );
}
