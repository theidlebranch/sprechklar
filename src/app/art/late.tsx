import type { ReactNode } from "react";

// A small set of recurring shapes gives the scenes a common scale and palette.
function Tree({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path d="M0-12C-68-15-26-138 1-137S61-12 0-12Z" fill="#326252"/>
    <path d="M-1-18C-24-25-37-73-1-134Q-54-43-1-18" fill="#70936c"/>
    <path d="M0 0v-106m0 65-19-20m19 4 17-22M0-75l-12-13" stroke="#eabb70" strokeWidth="3"/>
  </g>;
}

function House({ x, y, scale = 1, walls = "#fff2cc", floors = 2 }: {
  x: number; y: number; scale?: number; walls?: string; floors?: number;
}) {
  const top = -floors * 47;
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <rect x="-54" y={top} width="108" height={-top} fill={walls}/>
    <path d={`M54 0h32V${top}H54Z`} fill="#c38a5c"/>
    <g transform={`translate(0 ${top})`}>
      <path d="M-63 2 0-56 62 2" fill={walls}/>
      <path d="M0-56H34L93 1H57Z" fill="#963e27"/>
      <path d="M-61 0 0-56 59 0" stroke="#cd5730" strokeWidth="9"/>
      <circle cy="-20" r="8" fill="#345950"/>
      <path d="M-54 4H86" stroke="#a66440" strokeWidth="4"/>
    </g>
    {Array.from({ length: floors }, (_, i) => <g key={i} transform={`translate(0 ${-47*i})`}>
      {[-32,0,32,70].map(dx => !i && !dx ?
        <g key={dx}><path d="M-11 0v-24a11 11 0 0 1 22 0V0" fill="#923a2c"/><circle cx="6" cy="-13" r="2" fill="#ffd377"/></g>
        : <g key={dx} transform={`translate(${dx} -23)`}>
          <rect x="-9" y="-13" width="18" height="25" rx="2" fill="#305957"/>
          <path d="M-10-4H10M0-13V12" stroke={walls} strokeWidth="2"/>
          <path d="M-11 13H11" stroke="#ac6241" strokeWidth="3"/>
        </g>)}
    </g>)}
  </g>;
}

function Spark({x,y,r}: {x:number;y:number;r:number}) {
  return <g transform={`translate(${x} ${y}) scale(${r/50})`}>
    <path d="M0-50 13-16 51-14 21 9 31 45 0 24-31 45-21 9-51-14-13-16Z" fill="#eda33d" stroke="#a35021" strokeWidth="2"/>
    <path d="M0-48 5-6 48-14 15 3 30 43 0 16-29 43-14 3-48-14-5-7Z" fill="#ffda78"/>
  </g>;
}

function Portrait({x,y,hair,shirt,glasses}: {x:number;y:number;hair:string;shirt:string;glasses?:boolean}) {
  return <g transform={`translate(${x} ${y})`}>
    <circle r="65" fill="#f3cb8b"/>
    <path d="M-44 5Q-54-57-1-56 51-58 45 26H-45Z" fill={hair}/>
    <path d="M-51 40Q-11-3 49 41Q0 90-51 40" fill={shirt}/>
    <path d="M-13 12V28Q0 44 14 28V12" fill="#bf7354"/>
    <path d="M-34-15Q-17-19-12-37Q8-18 33-18V-4A33 32 0 0 1-33-4Z" fill={glasses?"#f5b788":"#b96b48"}/>
    <path d="M-13-5v3M13-5v3" stroke="#3b241d" strokeWidth="5"/>
    <path d="M-7 11Q0 18 7 11" stroke="#642f24" strokeWidth="2.5"/>
    {glasses && <g stroke="#28493e" strokeWidth="3">
      <circle cx="-14" cy="-4" r="11"/><circle cx="14" cy="-4" r="11"/><path d="M-3-4H3"/>
    </g>}
  </g>;
}

export const late: Record<string, ReactNode> = {
  "a1-u13-directions": <g>
    <path d="M26 221 73 83 165 110 260 65 361 96 412 242 288 221 146 267Z" fill="#fff3d3" stroke="#965537" strokeWidth="3"/>
    <path d="M165 110 260 65 288 221 146 267Z" fill="#eac896"/>
    <path d="M54 154 154 187 268 135 378 151M104 95 76 237M313 86 354 233M214 86 198 249" stroke="#fffdf3" strokeWidth="11"/>
    <path d="M55 203 89 213 99 180 150 197 221 168 270 181 291 158" stroke="#305d50" strokeWidth="5" strokeDasharray="7 9"/>
    <circle cx="56" cy="203" r="9" fill="#345a4f"/>
    <ellipse cx="288" cy="166" rx="43" ry="9" fill="#a05230" opacity=".3"/>
    <path d="M288 166Q228 103 228 71a60 60 0 0 1 120 0q0 32-60 95" fill="#d45730" stroke="#933f26" strokeWidth="3"/>
    <circle cx="288" cy="71" r="35" fill="#fff3d5"/>
    <path d="M276 55v32m24-32v32m-24-16h24" stroke="#31594e" strokeWidth="8"/>
    <path d="M243 61q3-24 29-34" stroke="#ffb57d" strokeWidth="5"/>
  </g>,
  "a1-u14-housing": <g>
    <Tree x={94} y={226} scale={1.22}/><House x={200} y={233} scale={1.36}/>
    <Tree x={345} y={222} scale={.85}/>
    <g transform="translate(314 193) rotate(63)">
      <path d="M-136 1H-30m-96-1v22m19-20v15" stroke="#a15f26" strokeWidth="16"/>
      <path d="M-136-3H-30m-96 0v22m19-19v13" stroke="#ffcf63" strokeWidth="11"/>
      <circle r="37" fill="#f7bd4d" stroke="#aa6122" strokeWidth="4"/>
      <circle r="20" fill="#78452c"/><circle r="16" fill="#ffe5bf"/>
      <path d="M-24-17Q-5-44 21-21" stroke="#fff3ad" strokeWidth="5"/>
    </g>
  </g>,
  "a1-u15-city": <g>
    <Tree x={49} y={220}/><House x={115} y={223} scale={.93} walls="#f2bc77" floors={3}/>
    <House x={223} y={222} scale={.87} floors={4}/><House x={320} y={220} scale={.77} walls="#e68356" floors={3}/>
    <Tree x={383} y={226} scale={.8}/>
    <path d="M28 242H410M65 252H372" stroke="#965431" strokeWidth="3"/>
    <g transform="translate(124 150)">
      <path d="M65 0 98-30 146-48 115-14 65 0" stroke="#64412d" strokeWidth="3"/>
      <rect x="12" y="68" width="185" height="23" rx="11" fill="#283b35"/>
      <rect width="210" height="82" rx="17" fill="#256055"/>
      <path d="M0 47V18Q0 0 18 0H192Q210 0 210 18V47" fill="#ffeecc"/>
      {[12,51,90,129,168].map(x=><rect key={x} x={x} y="10" width="30" height="30" rx="5" fill="#44605a"/>)}
      <path d="M0 56H210" stroke="#e9b64f" strokeWidth="5"/>
      <circle cx="193" cy="68" r="6" fill="#ffedbd"/>
    </g>
  </g>,
  "a1-u16-appointments": <g>
    <g transform="rotate(-8 174 139)">
      <rect x="58" y="55" width="233" height="192" rx="14" fill="#b37047"/>
      <rect x="58" y="44" width="233" height="190" rx="14" fill="#fff4d8" stroke="#a0613c" strokeWidth="3"/>
      <path d="M58 97V58Q58 44 72 44H277Q291 44 291 58V97" fill="#cb512e"/>
      {[88,130,172,214,256].map(x=><path key={x} d={`M${x} 30v36`} stroke="#473c31" strokeWidth="10"/>)}
      {[0,1,2].map(row=><g key={row}>{[0,1,2,3,4].map(col=><rect key={col} x={78+col*41} y={113+row*38} width="26" height="23" rx="4" fill="#dfc89f"/>)}</g>)}
      <circle cx="132" cy="162" r="23" stroke="#b74026" strokeWidth="5"/>
    </g>
    <circle cx="303" cy="178" r="80" fill="#285449" stroke="#193e37" strokeWidth="3"/>
    <circle cx="303" cy="178" r="67" fill="#fff5da" stroke="#e4a95c" strokeWidth="3"/>
    {Array.from({length:12},(_,i)=><path key={i} transform={`rotate(${i*30} 303 178)`} d="M303 119v7" stroke="#80543b" strokeWidth="4"/>)}
    <path d="M303 141v37l34 21" stroke="#294d45" strokeWidth="7"/>
    <circle cx="303" cy="178" r="7" fill="#c65431"/>
  </g>,
  "a1-u17-dreams": <g>
    <path d="M36 232Q78 141 180 169T407 222Q251 284 36 232" fill="#537965"/>
    <path d="M94 231Q232 211 205 171T294 80" stroke="#fff2c4" strokeWidth="4" strokeDasharray="8 11"/>
    <Spark x={318} y={71} r={58}/><Spark x={374} y={138} r={19}/>
    <g transform="translate(82 168) rotate(-18)">
      <path d="M0 0 184-48 73 51 39 28Z" fill="#fff4d6" stroke="#98522d" strokeWidth="3"/>
      <path d="M39 28 184-48 59 41 38 79Z" fill="#c75833"/>
      <path d="M38 79 59 41 73 51Z" fill="#823725"/>
      <path d="M59 41 184-48 120 80Z" fill="#f2bc76" stroke="#98522d" strokeWidth="2"/>
    </g>
    <Spark x={87} y={68} r={24}/>
  </g>,
  "a1-u19-people": <g>
    {[0,1].map(i=><g key={i} transform={i?"translate(322 155) rotate(12)":"translate(124 132) rotate(-12)"}>
      <rect x="-92" y="-98" width="184" height="212" rx="7" fill="#b56e47"/>
      <rect x="-92" y="-105" width="184" height="212" rx="7" fill="#fff6d8" stroke="#ae744f" strokeWidth="2"/>
      <rect x="-79" y="-91" width="158" height="157" fill={i?"#507b69":"#db7249"}/>
      <Portrait x={0} y={-13} hair={i?"#413329":"#633a25"} shirt={i?"#b5452d":"#285449"} glasses={!i}/>
      <path d="M-36 86h72" stroke="#d7bb8e" strokeWidth="4"/>
    </g>)}
  </g>,
  "a1-u20-chores": <g>
    <path d="M92 146Q67 72 132 85Q146 22 196 45T243 113L235 154Z" fill="#387466"/>
    <path d="M156 118Q173 35 218 74L238 108Q273 54 305 88T319 159Z" fill="#c45330"/>
    <path d="M64 123H346L325 218Q320 240 295 240H120Q92 240 88 218Z" fill="#c77d37" stroke="#92532a" strokeWidth="3"/>
    <path d="M66 144H343M80 167H337M85 190H330M91 213H326M99 232H311" stroke="#ffca78" strokeWidth="13"/>
    {Array.from({length:10},(_,i)=><path key={i} d={`M${85+i*26} 129l${(5-i)*4} 105`} stroke="#a25625" strokeWidth="5"/>)}
    <rect x="54" y="115" width="299" height="24" rx="12" fill="#efb15a" stroke="#9e572a" strokeWidth="3"/>
    <path d="M118 91Q205 37 200 122T224 200L137 211Q112 197 119 141T93 111Z" fill="#fff1d2" stroke="#bd8652" strokeWidth="2"/>
    <path d="m125 178 74-8m-71 21 75-8" stroke="#c7512c" strokeWidth="6"/>
    <path d="M304 250V146Q304 126 339 112V79H375V110Q404 141 404 158V250Q353 266 304 250" fill="#326657" stroke="#214b43" strokeWidth="3"/>
    <rect x="332" y="66" width="49" height="26" rx="5" fill="#ec9853"/>
    <ellipse cx="355" cy="189" rx="37" ry="43" fill="#fff1d1"/>
    <path d="M355 159Q313 210 355 214T355 159" fill="#699886"/>
    {[0,1,2].map((n)=><circle key={n} cx={[300,335,390][n]} cy={[60,24,46][n]} r={10+n*4} stroke="#fff5da" strokeWidth="3"/>)}
  </g>,
  "a1-u21-rules": <g>
    <path d="M27 241 140 154H292L419 241Z" fill="#405751"/>
    {[0,1,2,3,4].map(n=><path key={n} d={`M${110+n*46} 187h29l${(n-2)*19+8} 44h-45Z`} fill="#fff0d3"/>)}
    <Tree x={371} y={204} scale={1.17}/><Tree x={53} y={199} scale={.65}/>
    <path d="M122 197V72" stroke="#4f4539" strokeWidth="11"/>
    <circle cx="122" cy="92" r="63" fill="#fff4dd" stroke="#b54826" strokeWidth="4"/>
    <circle cx="122" cy="92" r="51" fill="#d8542e"/>
    <rect x="81" y="82" width="82" height="20" rx="3" fill="#fff6de"/>
    <path d="M297 232V37" stroke="#9d693a" strokeWidth="14"/>
    <rect x="253" y="13" width="87" height="176" rx="17" fill="#224437" stroke="#183e36" strokeWidth="3"/>
    {["#b45135","#d59233","#9acb74"].map((color,i)=><g key={color} transform={`translate(296 ${47+i*53})`}>
      <circle r="24" fill="#132f2b"/><circle r="19" fill={color}/><path d="M-12 0Q-10-12 0-12" stroke="#ffdc9b" strokeWidth="3"/>
    </g>)}
  </g>,
  "a1-u22-clothes": <g>
    <path d="M185 63V50Q219 32 196 17Q177 7 172 29M184 61 39 130H333Z" stroke="#854f31" strokeWidth="9"/>
    <path d="M134 85 81 105 13 201 60 229 111 164 109 249Q186 270 265 249L258 164 320 223 358 183 286 106 233 85Z" fill="#316556" stroke="#20493d" strokeWidth="3"/>
    <path d="M133 85Q183 159 234 85L220 76Q180 123 147 76Z" fill="#edb65f"/>
    <path d="M110 158Q186 175 260 158M110 183Q188 202 260 183M110 208Q188 227 260 208" stroke="#fff0d1" strokeWidth="13"/>
    <path d="M110 238Q189 258 264 238M23 189 68 216" stroke="#d5944b" strokeWidth="9"/>
    <path d="M280 229Q269 89 334 100T398 229" fill="#db643b" stroke="#9a4025" strokeWidth="3"/>
    <path d="M307 210Q296 102 334 102T373 210" stroke="#ab4b2b" strokeWidth="4"/>
    <circle cx="334" cy="92" r="26" fill="#f3b84e" stroke="#b8692f" strokeWidth="3"/>
    <rect x="269" y="208" width="141" height="47" rx="10" fill="#c9512a" stroke="#8c4026" strokeWidth="3"/>
    {Array.from({length:12},(_,i)=><path key={i} d={`M${282+i*10} 217v28`} stroke="#ef9762" strokeWidth="4"/>)}
  </g>,
  "a1-u23-weather": <g>
    <g transform="rotate(-16 183 133)">
      <path d="M189 23V223a24 24 0 0 1-48 0" stroke="#804328" strokeWidth="10"/>
      <path d="M25 145C48-12 323-12 353 145Q310 111 268 145Q189 96 107 145Q65 113 25 145" fill="#d55832" stroke="#97391e" strokeWidth="3"/>
      <path d="M107 145Q120 44 189 28Q259 45 268 145Q189 96 107 145" fill="#f2ac51" stroke="#a84a26" strokeWidth="2"/>
      <path d="M189 28V121" stroke="#fdd486" strokeWidth="4"/>
      <path d="M60 100Q94 47 157 39" stroke="#f99968" strokeWidth="6"/>
    </g>
    {[0,1].map(i=><g key={i} transform={i?"translate(328 146)":"translate(254 130) scale(.93)"}>
      <path d="M0 0H63V71Q114 67 114 103L0 105Z" fill={i?"#376959":"#26463d"} stroke="#1b4338" strokeWidth="3"/>
      <path d="M3 9H60M0 103H114" stroke="#efb950" strokeWidth="10"/>
      <path d="M50 25V66Q51 82 75 82" stroke="#87aa86" strokeWidth="4"/>
    </g>)}
    <path d="M39 78 28 99m277-62-9 19m56-15-13 25m53 15-12 22M50 216l-7 14m75-61-10 21" stroke="#58877b" strokeWidth="6"/>
  </g>,
  "a1-u24-celebrations": <g>
    <g transform="rotate(-14 152 160)">
      <rect x="38" y="85" width="239" height="156" rx="9" fill="#e1a555" stroke="#a96431" strokeWidth="3"/>
      <rect x="58" y="42" width="202" height="160" rx="5" fill="#fff6d8" stroke="#ab703e" strokeWidth="2"/>
      <path d="M161 109Q101 69 143 62Q160 62 161 76Q168 48 190 67Q208 80 161 109" fill="#c7522f"/>
      <path d="M109 125H211M125 139H195" stroke="#c69e6e" strokeWidth="4"/>
      <path d="M39 91 158 177 276 91V233Q276 241 266 241H46Q39 241 39 233Z" fill="#ffc979" stroke="#ac612e" strokeWidth="2"/>
      <path d="M44 237 143 159Q158 149 175 159L272 237" fill="#efad5a" stroke="#bd6932" strokeWidth="3"/>
    </g>
    <rect x="230" y="147" width="161" height="109" rx="6" fill="#345e50"/>
    <rect x="217" y="130" width="187" height="36" rx="5" fill="#51856b" stroke="#234a42" strokeWidth="2"/>
    <path d="M311 131V255" stroke="#dd6238" strokeWidth="31"/>
    <path d="M311 129C170 114 273 18 311 129C349 12 456 114 311 129Z" stroke="#c14d2c" strokeWidth="13"/>
    <circle cx="311" cy="124" r="15" fill="#ed8051"/>
    <Spark x={371} y={41} r={22}/>
  </g>,
};
