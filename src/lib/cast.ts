import type { CastMember } from "./schemas/unit";

const rank = { you: 0, partner: 1, present: 2 } as const;

type LessonCast = {
  learnerRole: string;
  partnerRole: string;
  cast?: CastMember[];
};

export function sceneCast(lesson: LessonCast, open = false): CastMember[] {
  const cast = lesson.cast?.length ? lesson.cast : open ? [
    { name: "You", role: lesson.learnerRole, part: "you" as const },
    { name: lesson.partnerRole, role: lesson.partnerRole, part: "partner" as const },
  ] : [
    { name: "You", role: lesson.learnerRole, part: "you" as const },
    { name: "Alex", role: lesson.partnerRole, part: "partner" as const },
  ];
  return [...cast].sort((a, b) => rank[a.part] - rank[b.part] || a.name.localeCompare(b.name));
}

export function speakingPartner(lesson: LessonCast, open = false) {
  const partner = sceneCast(lesson, open).find(member => member.part === "partner");
  if (!partner) return "Partner";
  return open && !lesson.cast?.length ? partner.role : partner.name;
}
