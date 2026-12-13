import type { ReactNode } from "react";

function Portrait({ x, y, scale = 1, shirt, hair, skin }: {
  x: number; y: number; scale?: number; shirt: string; hair: string; skin: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M-39 49Q-38 15 0 15T39 49Z" fill={shirt} />
      <path d="M-11 12V24Q0 37 11 24V10" fill={skin} />
      <ellipse cy="-9" rx="26" ry="31" fill={hair} />
      <circle cx="-22" cy="-3" r="6" fill={skin} />
      <circle cx="22" cy="-3" r="6" fill={skin} />
      <path d="M-22-12Q-8-12-3-26Q5-15 22-13V-1A22 22 0 0 1-22-1Z" fill={skin} />
      <path d="M-9-5v2M9-5v2M-5 7q5 5 10 0" stroke="#482d25" strokeWidth="2.8" />
    </g>
  );
}

function Pencil({ transform }: { transform: string }) {
  return (
    <g transform={transform}>
      <path d="M0 0 33-11H201Q208-11 208-4V5Q208 11 201 11H33Z" fill="#ffda99" stroke="#8c462d" strokeWidth="2" />
      <path d="M33-10H189V10H33L28 5 33 0 28-5Z" fill="#e69a36" />
      <path d="M33 1H189V10H33L28 5Z" fill="#bf662f" />
      <path d="M38-6H178" stroke="#ffe199" strokeWidth="3" />
      <path d="M0 0 13-5V5Z" fill="#303f36" />
      <path d="M185-10H201Q207-10 207-4V5Q207 10 201 10H185Z" fill="#df7558" />
      <path d="M176-11h15v22h-15z" fill="#38665a" />
      <path d="M180-10V8M187-10V7" stroke="#9eb99b" strokeWidth="2" />
    </g>
  );
}

export const early: Record<string, ReactNode> = {
  "a1-u01-introductions": (
    <g>
      <g transform="rotate(-9 156 125)">
        <path d="M38 118C38 16 257 13 257 118Q257 185 144 198Q116 221 74 223L91 186Q38 163 38 118" fill="#274b40" />
        <path d="M38 109C38 7 257 4 257 109Q257 176 144 189Q116 212 74 214L91 177Q38 154 38 109" fill="#47806b" stroke="#254b40" strokeWidth="2.5" />
        <path d="M55 100Q66 64 109 55" stroke="#9fbb92" strokeWidth="5" />
        <path d="M88 115v6m27-22v34m26-55v75m26-61v46m26-31v15" stroke="#fff1cd" strokeWidth="12" />
      </g>
      <g transform="rotate(8 302 173)">
        <path d="M207 177Q207 113 299 113T396 177Q396 210 361 226L382 251 322 237Q207 246 207 177" fill="#a4402b" />
        <path d="M207 168Q207 104 299 104T396 168Q396 201 361 217L382 242 322 228Q207 237 207 168" fill="#e67247" stroke="#9c442e" strokeWidth="2.5" />
        <path d="M234 140Q247 120 284 118" stroke="#ffb97d" strokeWidth="5" />
        {[267, 301, 335].map(x => <circle key={x} cx={x} cy="170" r="10" fill="#fff1ce" />)}
      </g>
      <path d="M288 78l13-27m7 39 28-17M49 176l-21 7m34 6-14 17" stroke="#ce7934" strokeWidth="6" />
    </g>
  ),
  "a1-u02-profile": (
    <g>
      <path d="M247 108C136 74 83 21 222 26Q384 27 227 107" stroke="#244e45" strokeWidth="26" />
      <path d="M247 104C136 70 83 17 222 22Q384 23 227 103" stroke="#467865" strokeWidth="21" />
      <path d="M247 104C136 70 83 17 222 22Q384 23 227 103" stroke="#e8bd73" strokeDasharray="4 6" strokeWidth="2" />
      <g transform="rotate(-8 198 158)">
        <rect x="64" y="86" width="270" height="161" rx="18" fill="#873b2b" />
        <rect x="64" y="78" width="270" height="161" rx="18" fill="#fff1ce" stroke="#8c4028" strokeWidth="2.5" />
        <path d="M65 112V96Q65 79 82 79H316Q333 79 333 96V112Z" fill="#d95d39" />
        <rect x="179" y="92" width="40" height="10" rx="5" fill="#813526" />
        <rect x="186" y="60" width="26" height="39" rx="6" fill="#e9a845" stroke="#805031" strokeWidth="2" />
        <path d="M191 66v26" stroke="#ffdda0" strokeWidth="4" />
        <rect x="85" y="129" width="89" height="91" rx="11" fill="#e7bc82" />
        <Portrait x={129} y={171} shirt="#346556" skin="#b86b43" hair="#492d24" />
        <path d="M199 145h98m-98 17h68" stroke="#406c59" strokeWidth="8" />
        <path d="M199 188h93m-93 13h45" stroke="#ce9261" strokeWidth="5" />
      </g>
      <Pencil transform="translate(253 247) rotate(-51)" />
    </g>
  ),
  "a1-u03-family": (
    <g>
      <g transform="rotate(12 230 150)">
        <rect x="122" y="49" width="228" height="204" rx="7" fill="#b75532" />
        <rect x="128" y="54" width="216" height="191" rx="5" fill="#e68a48" />
        <path d="M136 65H336V233H136Z" stroke="#ffcd88" strokeWidth="3" strokeDasharray="4 6" />
      </g>
      <g transform="rotate(-9 195 150)">
        <rect x="72" y="47" width="238" height="200" rx="5" fill="#ac7854" />
        <rect x="72" y="41" width="238" height="200" rx="5" fill="#fffae7" stroke="#a07250" strokeWidth="2" />
        <path fill="#bacfc1" d="M88 58H294V199H88z" />
        <circle cx="254" cy="93" r="22" fill="#ffda86" />
        <path d="M88 164Q131 111 195 163T294 141V199H88Z" fill="#689371" />
        <circle cx="137" cy="136" r="40" fill="#6c3827" />
        <Portrait x={140} y={140} scale={1.2} shirt="#b54f34" skin="#e39b6c" hair="#6c3827" />
        <Portrait x={241} y={138} scale={1.24} shirt="#2e554a" skin="#b76e48" hair="#472e24" />
        <Portrait x={190} y={165} scale={.7} shirt="#e5a839" skin="#cf8257" hair="#5b3526" />
        <path d="M191 230q-28-19-9-20 5 0 9 5 5-9 12-4 9 6-12 19" fill="#c6472d" />
        <path d="M149 32h81l-6 7 6 6-6 5 6 9h-81l5-8-5-7 6-6Z" fill="#edb65f" opacity=".8" />
      </g>
      <path d="M326 249q54-77 48-150" stroke="#365648" strokeWidth="4" />
      <path d="M374 132Q336 109 356 66Q392 81 374 132M366 174Q369 118 417 114Q410 161 366 174M359 195Q322 176 325 133Q367 151 359 195M341 227Q363 176 405 188Q384 227 341 227" fill="#498067" />
      <path d="M375 120l-16-40m11 88 34-43m-49 61-24-39m18 72 42-26" stroke="#b6c69a" strokeWidth="2" />
    </g>
  ),
  "a1-u04-furniture": (
    <g>
      <ellipse cx="227" cy="241" rx="183" ry="24" fill="#da9158" />
      <ellipse cx="227" cy="241" rx="164" ry="18" stroke="#ffe1a0" strokeWidth="4" strokeDasharray="5 7" />
      <path d="M105 201 95 245H111L129 201M257 197 275 244H289L280 190" fill="#81402c" />
      <rect x="82" y="49" width="215" height="155" rx="48" fill="#2b5246" />
      <rect x="91" y="46" width="194" height="146" rx="45" fill="#57836b" stroke="#2b5246" strokeWidth="2" />
      <path d="M104 85Q111 56 142 56H246" stroke="#98b598" strokeWidth="4" />
      {[145,190,235].map(x => <circle key={x} cx={x} cy="95" r="5" fill="#335b4a" />)}
      <rect x="67" y="151" width="239" height="65" rx="21" fill="#2c5146" />
      <rect x="94" y="152" width="190" height="43" rx="14" fill="#80a188" stroke="#2a5446" strokeWidth="3" />
      <path d="M98 171H274" stroke="#bec89e" strokeWidth="3" />
      {[58,259].map(x => <g key={x}>
        <rect x={x} y="128" width="53" height="84" rx="21" fill="#46735d" stroke="#2d5145" strokeWidth="2.5" />
        <path d={`M${x+9} 150q4-16 21-14`} stroke="#b1c19d" strokeWidth="4" />
      </g>)}
      <g transform="rotate(13 173 136)">
        <path d="M132 100q40 7 79 0-7 39 0 69-40-7-79 0 7-35 0-69" fill="#e97d4b" stroke="#a4482b" strokeWidth="2" />
        <path d="M144 140l15-18 15 18 15-18 12 16m-55 14 13-14 15 14 15-14 10 13" stroke="#ffde9e" strokeWidth="5" />
      </g>
      <path d="M358 65V232" stroke="#633728" strokeWidth="7" />
      <ellipse cx="358" cy="233" rx="42" ry="9" fill="#79402e" />
      <path d="M328 32H388L414 108Q365 119 302 108Z" fill="#e8a348" stroke="#a05c32" strokeWidth="2" />
      <path d="M345 35 334 105M375 35l12 71M358 35v71" stroke="#ffda8b" strokeWidth="5" />
      <path d="M386 112v34" stroke="#6b422d" strokeWidth="2" />
      <circle cx="386" cy="146" r="6" fill="#bf5531" />
    </g>
  ),
  "a1-u05-objects": (
    <g>
      <g transform="rotate(-11 177 140)">
        <path d="M92 48H238q12 0 12 12V236H94q-24 0-24-25V70Q70 48 92 48" fill="#284c42" />
        <path d="M90 197H245V229H90Q65 215 90 197" fill="#fff3d4" />
        <path d="M90 206h150M90 219h150" stroke="#d7a672" strokeWidth="2" />
        <path d="M70 213V59Q70 38 92 38H240q13 0 13 14V198H88Q70 198 70 213" fill="#497964" stroke="#294c41" strokeWidth="2" />
        <path d="M94 41V196" stroke="#89a88a" strokeWidth="4" />
        <rect x="121" y="71" width="102" height="55" rx="8" fill="#ffedc5" />
        <path d="M138 90h68m-68 15h37" stroke="#bb7951" strokeWidth="4" />
        <path d="M132 217h21v44l-10-10-11 10" fill="#e16a44" />
      </g>
      <Pencil transform="translate(46 203) rotate(-32)" />
      <path d="M241 174 290 222 368 144 319 95 264 114Z" fill="#fcda90" stroke="#b96334" strokeWidth="3" />
      <circle cx="277" cy="135" r="9" stroke="#a7542b" strokeWidth="5" />
      <path d="M279 138C252 106 233 16 320 46Q364 64 278 138" stroke="#8f5838" strokeWidth="4" />
      <g transform="rotate(32 317 182)">
        <path d="M273 188q44-9 88 0V209H344V228H324V210H273" fill="#c07630" />
        <path d="M273 184H361V202H339V219H326V202H273Z" fill="#f3b84e" stroke="#a65e2a" strokeWidth="2" />
        <path d="M285 190h65" stroke="#ffedb2" strokeWidth="3" />
        <circle cx="253" cy="194" r="25" stroke="#9e552d" strokeWidth="20" />
        <circle cx="253" cy="191" r="25" stroke="#efac49" strokeWidth="16" />
        <path d="M230 183q7-19 27-16" stroke="#ffecaa" strokeWidth="4" />
      </g>
    </g>
  ),
  "a1-u06-office": (
    <g>
      <rect x="94" y="75" width="232" height="118" rx="15" fill="#253e37" />
      <path d="M125 27H294V126H125Z" fill="#fffae8" stroke="#bd8652" strokeWidth="2" />
      <path d="M147 48h69m-69 17h120m-120 12h83" stroke="#7ea38d" strokeWidth="5" />
      <rect x="57" y="93" width="305" height="125" rx="21" fill="#2a5248" />
      <rect x="57" y="91" width="305" height="75" rx="20" fill="#558870" stroke="#33584c" strokeWidth="2" />
      <path d="M75 110q5-10 15-10h230" stroke="#99b797" strokeWidth="4" />
      <rect x="259" y="113" width="76" height="32" rx="7" fill="#24483e" />
      <circle cx="282" cy="129" r="6" fill="#f8c677" />
      <circle cx="310" cy="129" r="6" fill="#ed8056" />
      <rect x="95" y="151" width="210" height="54" rx="11" fill="#1e3d35" />
      <path d="M120 166H277L249 251H87Z" fill="#f5d399" stroke="#b97e4a" strokeWidth="2" />
      <path d="M123 166H276L245 242H94Z" fill="#ffffec" />
      <path d="M139 181h98m-102 11h65m-70 11h89m-93 11h36" stroke="#ab7f5e" strokeWidth="4" />
      <g transform="rotate(-12 323 207)">
        <rect x="248" y="163" width="153" height="86" rx="6" fill="#cb5636" stroke="#903b28" strokeWidth="2" />
        <path d="M249 244 323 185 400 244" fill="#e9744a" stroke="#a54327" strokeWidth="2" />
        <path d="M251 166H398L334 217Q324 225 315 217Z" fill="#ffab70" stroke="#ae4d2e" strokeWidth="2" />
        <circle cx="324" cy="216" r="11" fill="#ffdf95" />
      </g>
    </g>
  ),
  "a1-u07-hobbies": (
    <g>
      <g transform="translate(151 161) rotate(55) scale(.93)">
        <path d="M-21-146H21V25H-21Z" fill="#633526" stroke="#43291e" strokeWidth="2" />
        {[-136,-116,-96,-77,-59,-42,-26].map(y => <path key={y} d={`M-20 ${y}h40`} stroke="#eac685" strokeWidth="2" />)}
        <path d="M-23-143 -30-210Q0-222 30-210L23-143Z" fill="#995331" stroke="#602d21" strokeWidth="3" />
        {[-195,-176,-157].map(y => <path key={y} d={`M-36 ${y}h12m48 0h12`} stroke="#e6ac53" strokeWidth="9" />)}
        <path d="M-48-38C-109 3-32 19-78 66C-148 174 119 177 80 66C43 20 99-2 48-38Q0-66-48-38" transform="translate(10 4)" fill="#8f3d28" />
        <path d="M-48-38C-109 3-32 19-78 66C-148 174 119 177 80 66C43 20 99-2 48-38Q0-66-48-38" fill="#ed9e47" stroke="#964929" strokeWidth="3" />
        <path d="M-57-17Q-70-1-52 29M-75 79Q-95 122-22 130" stroke="#ffdd89" strokeWidth="6" />
        <circle cy="20" r="36" fill="#f4d18c" stroke="#ae5631" strokeWidth="4" />
        <circle cy="20" r="27" fill="#4a2d24" />
        <rect x="-38" y="83" width="76" height="17" rx="5" fill="#6f3a29" />
        {[-13,-5,5,13].map(x => <path key={x} d={`M${x} -204V91`} stroke="#fff1cd" strokeWidth="1.6" />)}
      </g>
      <path d="M305 201v-54l68-17v55" stroke="#316453" strokeWidth="7" />
      <path d="M305 159l68-17v-15l-68 16" fill="#316453" />
      <ellipse cx="293" cy="202" rx="16" ry="11" fill="#316453" transform="rotate(-20 293 202)" />
      <ellipse cx="361" cy="186" rx="16" ry="11" fill="#316453" transform="rotate(-20 361 186)" />
      <path d="M122 77V31l26 13" stroke="#c65434" strokeWidth="8" />
      <ellipse cx="110" cy="78" rx="16" ry="11" transform="rotate(-18 110 78)" fill="#c65434" />
    </g>
  ),
  "a1-u08-plans": (
    <g>
      <g transform="rotate(-9 156 155)">
        <path d="M70 97H247L220 243H96Z" fill="#fff3cf" stroke="#ab5234" strokeWidth="2" />
        {[83,117,151,185,219].map(x => <path key={x} d={`M${x} 98l${(151-x)/6} 144h17l${(x-151)/6} -144Z`} fill="#d05333" />)}
        {[78,110,142,174,206,222,91,123,155,187].map((x,i) =>
          <g key={x} transform={`translate(${x} ${i<6 ? 88 : 63+i%3*8}) rotate(${x})`}>
            <path d="M-16 7Q-32-9-13-15Q-7-36 11-21Q31-18 20 1Q25 23 4 18Q-16 25-16 7" fill="#ffe5a0" stroke="#cb8a42" strokeWidth="2" />
            <path d="M-10 5Q-4 0 4 9Q3-4 13-7" stroke="#efbe60" strokeWidth="4" />
          </g>)}
        <path d="M68 97H249V115H68Z" fill="#eb7548" stroke="#aa4328" strokeWidth="2" />
        <ellipse cx="158" cy="174" rx="51" ry="35" fill="#fff0ca" stroke="#c58039" strokeWidth="3" />
        <path d="M158 148l7 17 20 1-15 13 4 17-16-9-17 9 4-17-15-13 20-1Z" fill="#be492c" />
      </g>
      <g transform="rotate(16 302 188)">
        <path d="M207 137H399V176Q374 188 399 200V239H207V200Q232 188 207 176Z" fill="#528269" stroke="#244d42" strokeWidth="3" />
        <path d="M222 151H384V170Q359 188 384 206V225H222V206Q247 188 222 170Z" stroke="#fbdf98" strokeWidth="2" />
        <path d="M337 140v95" stroke="#eed5a3" strokeWidth="3" strokeDasharray="4 6" />
        <circle cx="282" cy="188" r="28" fill="#ffedc5" />
        <path d="M275 174l21 14-21 14Z" fill="#346459" />
      </g>
    </g>
  ),
  "a1-u10-travel": (
    <g>
      <path d="M56 246H385M80 224H358" stroke="#674032" strokeWidth="5" />
      {[87,143,199,255,311].map(x => <path key={x} d={`M${x} 254l22-35`} stroke="#a06944" strokeWidth="7" />)}
      <g transform="translate(48 0)">
        <path d="M94 41l23-26h53l26 26" stroke="#384c44" strokeWidth="6" />
        <path d="M102 201 62 242H84L123 201M178 201l43 41h24l-46-41" fill="#38483d" />
        <path d="M184 38Q265 47 303 103V197L199 221Z" fill="#ac482e" stroke="#7e3828" strokeWidth="2" />
        <path d="M236 87l58 20v40l-58 3Z" fill="#294e48" />
        <path d="M257 86v68m22-60v57" stroke="#ffdda2" strokeWidth="4" />
        <path d="M230 169l72-8v13l-72 12" fill="#f3b763" />
        <rect x="50" y="34" width="184" height="185" rx="39" fill="#df6842" stroke="#8c3d2c" strokeWidth="3" />
        <path d="M52 150H232V180H52Z" fill="#ffdf92" />
        <rect x="66" y="74" width="151" height="65" rx="14" fill="#204b43" stroke="#ffe0a2" strokeWidth="5" />
        <path d="M143 74v64" stroke="#ffdda0" strokeWidth="5" />
        <path d="m79 116 29-31m-11 38 14-14m48 5 27-29" stroke="#729b88" strokeWidth="8" />
        <rect x="110" y="47" width="63" height="15" rx="7" fill="#462e24" />
        {[85,196].map(x=><circle key={x} cx={x} cy="170" r="13" fill="#fff3d4" stroke="#943d29" strokeWidth="4" />)}
        <path d="M119 188h47m-44 10h41" stroke="#7a3023" strokeWidth="5" />
      </g>
      <path d="M290 203V186Q290 173 304 173H333Q347 173 347 186V203" stroke="#593729" strokeWidth="7" />
      <rect x="251" y="189" width="141" height="73" rx="11" fill="#d6923e" stroke="#7c4c2b" strokeWidth="2.5" />
      <path d="M275 190v70m91-70v70" stroke="#81512c" strokeWidth="9" />
      <path d="M257 203v-4h128" stroke="#ffd882" strokeWidth="3" />
      <rect x="299" y="211" width="42" height="28" rx="3" transform="rotate(-12 320 225)" fill="#fff0bf" />
      <path d="m305 229 9-11 8 7 6-11 9 10Z" fill="#46735b" />
    </g>
  ),
  "a1-u11-routine": (
    <g>
      <g transform="rotate(-9 164 145)">
        <path d="M111 202 86 236M221 197 244 236" stroke="#60412f" strokeWidth="15" />
        <path d="M115 69 96 40m111 29 21-29M164 39V23m-9 0h18" stroke="#47382b" strokeWidth="6" />
        <path d="M52 75Q52 2 123 26ZM205 26Q275 2 275 75Z" fill="#dc7042" stroke="#973e2a" strokeWidth="3" />
        <path d="M67 52q11-23 32-19m124 2q20 0 34 16" stroke="#ffbf74" strokeWidth="5" />
        <circle cx="170" cy="142" r="100" fill="#204b41" />
        <circle cx="160" cy="140" r="100" fill="#4a8068" stroke="#264d42" strokeWidth="3" />
        <circle cx="160" cy="140" r="85" fill="#fff2cf" stroke="#daa456" strokeWidth="4" />
        {Array.from({ length: 12 }, (_, i) =>
          <path key={i} d="M160 65v8" transform={`rotate(${i * 30} 160 140)`} stroke="#70412f" strokeWidth={i%3 ? 3 : 6} />)}
        <path d="M124 170 160 140 187 90" stroke="#294c43" strokeWidth="8" />
        <path d="M150 132 208 178" stroke="#cc5035" strokeWidth="3" />
        <circle cx="160" cy="140" r="8" fill="#d56537" />
      </g>
      <g transform="translate(235 122) rotate(9 71 92)">
        <ellipse cx="70" cy="113" rx="98" ry="22" fill="#9d5a35" />
        <ellipse cx="70" cy="108" rx="98" ry="22" fill="#fff1d2" stroke="#ad653f" strokeWidth="2" />
        <path d="M25 86C-8 43 2 17 51 24Q74 12 95 26Q142 37 108 88Q93 109 25 86" transform="rotate(13 75 55)" fill="#c36a32" stroke="#89462d" strokeWidth="3" />
        <path d="M25 78Q-5 23 48 32Q68 18 98 37Q125 44 106 86Q84 102 25 78" fill="#f5bc63" />
        <path d="M36 67Q20 36 58 47Q80 28 91 56Q127 76 82 85Q42 95 36 67" fill="#fffae7" />
        <circle cx="67" cy="62" r="18" fill="#ec9730" />
        <path d="M55 60q2-9 11-9" stroke="#ffe49a" strokeWidth="5" />
      </g>
    </g>
  ),
  "a1-u12-trips": (
    <g>
      <path d="M69 62q165 46 319-26" stroke="#835037" strokeWidth="3" />
      <path d="M94 69l10 34 27-28M238 77l21 32 17-38" fill="#d05e36" />
      <path d="M140 76l13 39 27-35M286 69l26 27 9-36" fill="#3c785d" />
      <path d="M187 80l19 35 21-37M333 56l28 25 9-37" fill="#eab250" />
      <g transform="rotate(7 285 190)">
        <path d="M269 157q64-79 84-37t-84 37" fill="#db643b" stroke="#ae452c" strokeWidth="4" />
        <path d="M279 150q41-41 58-26" stroke="#ffb57d" strokeWidth="5" />
        <rect x="224" y="156" width="162" height="87" rx="6" fill="#e8a34c" stroke="#96532f" strokeWidth="2" />
        <path d="M224 172H385V189H224Z" fill="#bd6633" />
        <rect x="213" y="143" width="183" height="35" rx="6" fill="#ffce72" stroke="#a66136" strokeWidth="2" />
        <path d="M289 144h25v99h-25z" fill="#cd4b32" />
        <path d="M296 150v83" stroke="#ea7149" strokeWidth="5" />
      </g>
      <g transform="rotate(-5 157 166)">
        <path d="M150 119C80 59 78 140 150 119C218 52 230 138 150 119" fill="#ffd482" stroke="#c77c36" strokeWidth="7" />
        <rect x="69" y="137" width="180" height="121" rx="7" fill="#447963" stroke="#2c5146" strokeWidth="2" />
        <path d="M70 143H247V171H70Z" fill="#2c5748" />
        {[94,125,190,221].map(x => <path key={x} d={`M${x} 180v67`} stroke="#a7bb91" strokeWidth="8" strokeDasharray="1 22" />)}
        <rect x="55" y="117" width="207" height="40" rx="7" fill="#6a9980" stroke="#31594c" strokeWidth="2.5" />
        <path d="M65 125h184" stroke="#a8c397" strokeWidth="4" />
        <path d="M139 117H172V258H139Z" fill="#e9a93e" />
        <path d="M147 123V250" stroke="#ffde8a" strokeWidth="7" />
        <path d="M156 121q35 24 48 63" stroke="#ffe8b7" strokeWidth="2" />
        <path d="m185 184 12-10 14 2 16 26-28 11Z" fill="#ffefc1" />
        <path d="M208 204q-23-8-10-14 3-10 10-2t0 16" fill="#d96440" />
      </g>
    </g>
  ),
};
