import type { ReactNode } from "react";

type Props = {
  speaker: "partner" | "learner";
  text: string;
  drafting?: boolean;
  partnerName?: string;
  children?: ReactNode;
};

export function Message({ speaker, text, drafting, partnerName = "Partner", children }: Props) {
  return (
    <li data-speaker={speaker}>
      <strong>{speaker === "learner" ? "You" : partnerName}</strong>
      {drafting && <small role="status">Drafting…</small>}
      <p lang="de">{text}</p>
      {children}
    </li>
  );
}
