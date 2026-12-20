import { CoffeeAndCake } from "../coffee-and-cake";
import { Tea } from "../tea";
import { early } from "./early";
import { late } from "./late";

const scenes = { ...early, ...late };
const shared: Record<string, string> = {
  "a2-u06-shopping": "a1-u22-clothes",
  "a2-u07-restaurant": "a1-u09-food",
  "a2-u08-doctor-appointment": "a1-u18-health",
  "a2-u01-jobs": "a1-u06-office",
  "a2-u02-family-stories": "a1-u03-family",
  "a2-u03-furnishing": "a1-u04-furniture",
  "a2-u04-magazine": "a1-u05-objects",
  "a2-u05-excursions": "a1-u12-trips",
  "a2-u09-weekend": "a1-u08-plans",
  "a2-u10-travel-notes": "a1-u10-travel",
  "a2-u11-meetups": "a1-u16-appointments",
  "a2-u12-events": "a1-u24-celebrations",
  "a2-u13-advice": "a1-u17-dreams",
  "a2-u14-fitness": "a1-u07-hobbies",
  "a2-u15-meals": "a1-u09-food",
  "a2-u16-support": "a1-u18-health",
  "a2-u17-priorities": "a1-u11-routine",
  "a2-u18-documentary": "a1-u15-city",
  "a2-u19-reviews": "a1-u09-food",
  "a2-u20-good-news": "a1-u24-celebrations",
  "a2-u21-interviews": "a1-u19-people",
  "a2-u22-surprises": "a1-u23-weather",
  "a2-u23-travel-posts": "a1-u13-directions",
  "a2-u24-story-club": "a1-u05-objects",
  "b1-u01-character": "a1-u19-people",
  "b1-u02-internship": "a1-u06-office",
  "b1-u03-housing-data": "a1-u14-housing",
  "b1-u04-complaints": "a1-u16-appointments",
  "b1-u05-media": "a1-u05-objects",
  "b1-u06-dinner": "a1-u09-food",
  "b1-u07-pets": "a1-u14-housing",
  "b1-u08-strengths": "a1-u19-people",
  "b1-u09-wellbeing": "a1-u07-hobbies",
  "b1-u10-mishaps": "a1-u10-travel",
  "b1-u11-happy-moments": "a1-u03-family",
  "b1-u12-company-events": "a1-u24-celebrations",
  "b1-u13-misunderstandings": "a1-u13-directions",
  "b1-u14-courses": "a1-u07-hobbies",
  "b1-u15-applications": "a1-u06-office",
  "b1-u16-youth": "a1-u03-family",
  "b1-u17-biography": "a1-u17-dreams",
  "b1-u18-news": "a1-u15-city",
  "b1-u19-tourism": "a1-u12-trips",
  "b1-u20-hut-rules": "a1-u21-rules",
  "b1-u21-promotion": "a1-u15-city",
  "b1-u22-history": "a1-u10-travel",
  "b1-u23-agreement": "a1-u08-plans",
  "b1-u24-convictions": "a1-u20-chores",
};

// Illustrations are part of the server-rendered page. No browser-side lookup,
// generation request or storage credentials are needed when the scenario changes.
export function LessonArt({ unit }: { unit: string }) {
  const key = shared[unit] ?? unit;
  if (key === "a1-u09-food") return <CoffeeAndCake />;
  if (key === "a1-u18-health") return <Tea />;
  return (
    <svg viewBox="0 0 440 290" aria-hidden="true" className="today-art w-full max-h-44 [filter:saturate(.68)]" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <filter id="paper-grain"><feTurbulence type="fractalNoise" baseFrequency=".67" numOctaves="3" /></filter>
      </defs>
      <circle cx="221" cy="142" r="118" fill="#eea769" opacity=".3"/>
      <path d="M66 51v24M54 63h24M400 119v13m-6-6h12M367 43v14m-7-7h14" stroke="#dc7c39" strokeWidth="3.5"/>
      <ellipse cx="221" cy="232" rx="182" ry="25" fill="#9b4b2c" opacity=".22"/>
      {scenes[key] ?? scenes["a1-u01-introductions"]}
      <circle cx="220" cy="144" r="133" filter="url(#paper-grain)" opacity=".15" className="mix-blend-soft-light"/>
    </svg>
  );
}
