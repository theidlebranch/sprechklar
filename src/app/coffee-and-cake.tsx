import styles from "./today.module.css";

export function CoffeeAndCake() {
  return (
    <svg className={styles.art} viewBox="0 0 450 290" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <pattern id="cloth" width="32" height="32" patternUnits="userSpaceOnUse" patternTransform="rotate(-16) skewX(26)">
          <path fill="#fdf1da" d="M0 0h32v32H0z" />
          <path fill="#d6603c" opacity=".38" d="M0 1h32v12H0zM1 0h12v32H1z" fillRule="evenodd" />
          <path fill="#bd512e" opacity=".68" d="M1 1h12v12H1z" />
        </pattern>
        <pattern id="crumb" width="21" height="17" patternUnits="userSpaceOnUse">
          <path d="M4 13h2m4-8h1m6 5h.3M3 3h.4" stroke="#9e462b" opacity=".6" strokeWidth="1.7" />
        </pattern>
        <clipPath id="coffee-grain"><circle cx="247" cy="142" r="115" /></clipPath>
      <filter id="grain" x="0%" y="0%" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency=".62" numOctaves="3" stitchTiles="stitch" />
        </filter>
      </defs>

      <circle cx="247" cy="142" r="115" fill="#ef9e5e" opacity=".28" />
      <path d="M72 218 272 143 440 210 238 285z" fill="url(#cloth)" />
      <ellipse cx="225" cy="207" rx="182" ry="33" fill="#793628" opacity=".18" />
      <g transform="rotate(14 340 142)">
        <path stroke="#334d3c" strokeWidth="3" d="M312 194Q318 108 361 43m-33 73 45-41m-55 79 55-37m-29-80-9 58" />
        <path fill="#48644b" d="M349 63Q346 20 389 8q-8 43-40 55M331 83Q301 66 309 30q34 15 22 53M346 100q15-42 57-43-17 42-57 43M325 129q-45-24-36-63 34 8 36 63M340 139q30-48 80-35-32 36-80 35" />
        <path stroke="#c5c494" d="m354 53 24-33m-49 57-15-36m38 52 41-29m-72 56-27-43m56 56 56-26" />
      </g>

      {/* Porcelain saucer and coffee */}
      <ellipse cx="144" cy="192" rx="124" ry="38" fill="#b96c45" />
      <ellipse cx="144" cy="187" rx="125" ry="38" fill="#fff3d4" stroke="#92462d" strokeWidth="2" />
      <ellipse cx="144" cy="187" rx="112" ry="32" stroke="#da6a44" strokeWidth="3" />
      <ellipse cx="152" cy="187" rx="87" ry="23" fill="#d9a271" />
      <path d="M88 126C5 73 20 170 103 167" stroke="#254e47" strokeWidth="19" />
      <path d="M88 124C5 71 20 168 103 165" stroke="#578471" strokeWidth="13" />
      <path d="M40 131q-1-23 27-16" stroke="#dfd49e" strokeWidth="3" />
      <path d="M65 107q4 92 84 92t82-92z" fill="#2f6357" stroke="#264a43" strokeWidth="2" />
      <path d="M66 109q25 65 127 72Q91 220 66 109" fill="#467e6b" />
      <path d="M83 135q11 27 31 37" stroke="#9ab598" strokeWidth="5" />
      <ellipse cx="148" cy="107" rx="83" ry="27" fill="#ffeecc" stroke="#2e5144" strokeWidth="2" />
      <ellipse cx="148" cy="109" rx="75" ry="21" fill="#6a3123" />
      <ellipse cx="148" cy="112" rx="73" ry="18" fill="#bf6436" />
      <path d="M141 125q-54-17-28-24 13-4 30 5 15-10 33-5 24 6-35 24" fill="#fff1d2" />
      <path d="M123 105q-12 3 19 14 35-12 21-14m-32 1q-2 2 11 8l13-8" stroke="#d88a55" strokeWidth="2" />
      <path d="M125 74c10-15-21-19-2-42m29 32c19-20-20-25 8-53m17 61c19-12-5-17 7-30" stroke="#fff9e8" strokeWidth="5" />

      {/* Layered cherry cake */}
      <ellipse cx="303" cy="207" rx="109" ry="36" fill="#b86540" />
      <ellipse cx="303" cy="202" rx="110" ry="36" fill="#fff7df" stroke="#9f482d" strokeWidth="2" />
      <ellipse cx="303" cy="202" rx="99" ry="30" stroke="#52725d" strokeWidth="3" />
      <path fill="#dfb182" d="m218 197 119-18 50 21-30 20-127-10z" />
      <path fill="#bf5b31" d="m218 146 89-27 71 17-3 61-28 18-128-15z" />
      <path fill="#efa85c" d="m218 146 131 15-2 52-128-15z" />
      <path fill="url(#crumb)" d="m218 146 131 15-2 52-128-15z" />
      <path fill="#a53422" d="m219 169 130 14 28-17v13l-29 17-129-14z" />
      <path fill="#ffefd0" d="m219 174 129 16 28-17v8l-29 18-128-15z" />
      <path fill="#ffefcb" stroke="#cd7e49" strokeWidth="1.7" d="m217 143 101-39q40 1 61 24l-1 18-29 20-130-14z" />
      <path fill="#fff9e6" d="m219 143 99-38q40 1 60 23l-30 20z" />
      <path fill="#fcdeb2" d="m348 148 30-20-1 18-28 19z" />
      <path fill="#da5235" d="M264 139q-3-7 11-7t13 7zM350 140q-4-7 6-8t7 5z" />
      <path fill="#fee9c6" d="M291 128q-7-8 4-14-2-7 9-10 16-14 28 0 14 0 14 12 9 2 3 13-24 10-58-1" />
      <path fill="#fffdf3" d="M296 115q-5-8 12-10 11-16 25-2 9-1 12 9-15 10-31 6t-18-3" />
      <circle cx="320" cy="100" r="15" fill="#ad3020" />
      <circle cx="316" cy="98" r="12" fill="#dc4027" />
      <path d="M309 97q2-6 7-5" stroke="#ffbf8f" strokeWidth="3" />
      <path d="M320 93q-3-24-24-32" stroke="#493a29" strokeWidth="3" />
      <path d="M248 208h2m9 2h1m-28-4h2m124 3 2-1" stroke="#ab4b2d" strokeWidth="3" />
      <path d="M236 44v18m-9-9h18M52 65v12m-6-6h12m190 11v7m-4-4h8" stroke="#d87c39" strokeWidth="3.5" />
      <circle cx="247" cy="142" r="115" clipPath="url(#coffee-grain)" filter="url(#grain)" opacity=".18" style={{ mixBlendMode: "soft-light" }} />
    </svg>
  );
}
