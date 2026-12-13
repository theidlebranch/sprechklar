import { CoffeeAndCake } from "../coffee-and-cake";
import { Tea } from "../tea";
import styles from "../today.module.css";
import { early } from "./early";
import { late } from "./late";

const scenes = { ...early, ...late };
const shared: Record<string, string> = {
  "a2-u06-shopping": "a1-u22-clothes",
  "a2-u07-restaurant": "a1-u09-food",
  "a2-u08-doctor-appointment": "a1-u18-health",
};

// Illustrations are part of the server-rendered page. No browser-side lookup,
// generation request or storage credentials are needed when the scenario changes.
export function LessonArt({ unit }: { unit: string }) {
  const key = shared[unit] ?? unit;
  if (key === "a1-u09-food") return <CoffeeAndCake />;
  if (key === "a1-u18-health") return <Tea />;
  return (
    <svg viewBox="0 0 440 290" aria-hidden="true" className={styles.art} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <filter id="paper-grain"><feTurbulence type="fractalNoise" baseFrequency=".67" numOctaves="3" /></filter>
      </defs>
      <circle cx="221" cy="142" r="118" fill="#eea769" opacity=".3"/>
      <path d="M66 51v24M54 63h24M400 119v13m-6-6h12M367 43v14m-7-7h14" stroke="#dc7c39" strokeWidth="3.5"/>
      <ellipse cx="221" cy="232" rx="182" ry="25" fill="#9b4b2c" opacity=".22"/>
      {scenes[key] ?? scenes["a1-u01-introductions"]}
      <circle cx="220" cy="144" r="133" filter="url(#paper-grain)" opacity=".15" style={{ mixBlendMode: "soft-light" }}/>
    </svg>
  );
}
