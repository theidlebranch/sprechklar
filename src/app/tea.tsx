import styles from "./today.module.css";

export function Tea() {
  return (
    <svg className={styles.art} viewBox="0 0 450 290" aria-hidden fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <pattern id="tea-napkin" width="17" height="17" patternUnits="userSpaceOnUse" patternTransform="rotate(18)">
          <path fill="#fff1d2" d="M0 0h17v17H0z" />
          <path stroke="#b94a28" strokeWidth="2" d="M2 0v17M6 0v17" />
        </pattern>
        <filter id="tea-grain"><feTurbulence type="fractalNoise" baseFrequency=".68" numOctaves="3" /></filter>
      </defs>
      <circle cx="238" cy="145" r="115" fill="#ec9a52" opacity=".27" />
      <path d="M8 203 209 148 443 207 254 276Z" fill="url(#tea-napkin)" />
      <ellipse cx="227" cy="209" rx="185" ry="29" fill="#763c28" opacity=".26" />
      {/* Stoneware teapot */}
      <path d="M109 105C6 28-2 196 111 176" stroke="#26483e" strokeWidth="24" />
      <path d="M109 104C6 27-2 195 111 175" stroke="#508470" strokeWidth="19" />
      <path d="M86 96Q43 69 37 110" stroke="#afc7a6" strokeWidth="4" />
      <path d="M220 125Q249 130 263 94L302 87C283 104 278 167 236 183Z" fill="#39725e" stroke="#294c43" strokeWidth="2" />
      <path d="M249 135Q268 118 270 105" stroke="#a9c49b" strokeWidth="4" />
      <path d="M262 94q4 13 40-7z" fill="#233f38" />
      <path d="M114 81C38 143 78 203 110 214Q169 228 219 211C259 181 269 132 209 81Z" fill="#528674" stroke="#244639" strokeWidth="2.5" />
      <path d="M75 143Q121 210 234 179L237 187Q216 238 108 212Q73 192 75 143" fill="#2c5e50" />
      <path d="M93 133q2-12 15-24m7-7 3-2" stroke="#b2c7a4" strokeWidth="5" />
      <path d="M79 131Q145 152 243 130M76 141Q161 164 247 141" stroke="#f6cd83" strokeWidth="3" />
      <path d="M106 82Q150 27 219 78Q194 108 106 82" fill="#4a7861" stroke="#25483c" strokeWidth="2.5" />
      <path d="M120 75Q156 52 199 72" stroke="#9cb492" strokeWidth="4" />
      <ellipse cx="161" cy="55" rx="18" ry="10" fill="#e69f4f" stroke="#77482e" strokeWidth="2" />
      <path d="m153 52 10-1" stroke="#ffeab8" strokeWidth="4" />
      {/* Cup with lemon and a dangling tea bag */}
      <ellipse cx="311" cy="220" rx="105" ry="29" fill="#9c4934" />
      <ellipse cx="311" cy="215" rx="105" ry="29" fill="#fff0cf" stroke="#9c4934" strokeWidth="2" />
      <ellipse cx="311" cy="215" rx="95" ry="23" stroke="#d86539" strokeWidth="2.5" />
      <ellipse cx="309" cy="216" rx="65" ry="14" fill="#d89152" />
      <path d="M361 161C430 116 425 195 353 193" stroke="#943c29" strokeWidth="18" />
      <path d="M361 160C430 115 425 194 353 192" stroke="#df6945" strokeWidth="13" />
      <path d="M241 146Q245 218 309 218T379 146" fill="#da6b41" stroke="#953c28" strokeWidth="2" />
      <path d="M247 174Q304 208 369 184Q318 256 247 174" fill="#b4492a" />
      <ellipse cx="310" cy="146" rx="69" ry="19" fill="#fff5ce" stroke="#953c28" strokeWidth="2" />
      <ellipse cx="310" cy="148" rx="60" ry="14" fill="#9a4222" />
      <ellipse cx="310" cy="151" rx="55" ry="10" fill="#d9872f" />
      <path d="M284 137a30 30 0 0 1 57 8Z" fill="#ffbf3e" stroke="#ae5324" strokeWidth="2" />
      <path d="M290 135a24 24 0 0 1 45 7Zm21 3-11-18m11 18 4-22m-4 22 17-13" stroke="#fff1c8" strokeWidth="3" />
      <path d="M283 152q-24 13-27 56" stroke="#fff3d4" strokeWidth="2" />
      <path d="m245 201 10-6 10 5 2 21-20 1z" fill="#ffdc8a" stroke="#88482b" strokeWidth="1.5" />
      <path d="M252 207q10-6 9 2-2 5-6 8-11-6-3-10" fill="#b4492a" />
      <path d="M310 90c19-20-20-33 10-58m18 73c13-23-8-30 9-45" stroke="#fff8e6" strokeWidth="5" />
      <path d="M87 36v18m-9-9h18M266 46v13m-6-6h12m107 45v16m-8-8h16" stroke="#d97a36" strokeWidth="3.5" />
      <circle cx="238" cy="145" r="115" filter="url(#tea-grain)" opacity=".15" style={{ mixBlendMode: "soft-light" }} />
    </svg>
  );
}
