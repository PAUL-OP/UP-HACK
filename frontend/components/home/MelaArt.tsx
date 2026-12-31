import type { ReactNode } from "react";

// All pictures of the mela are drawn here as SVG, so no image has to be downloaded.
// They are decoration: every one is hidden from screen readers.

const r = (n: number) => Math.round(n * 10) / 10;

/** An arch with small scallops, as in a haveli. The path starts and ends at the ground. */
function archPath(cx: number, half: number, top: number, spring: number, ground: number, scallops = 5) {
  const side = (dir: 1 | -1) =>
    Array.from({ length: scallops + 1 }, (_, i) => {
      const t = i / scallops; // from the side of the arch (0) to its tip (1)
      const x = (1 - t) ** 2 * half + 2 * t * (1 - t) * half * 0.92;
      const y = (1 - t) ** 2 * spring + 2 * t * (1 - t) * (top + (spring - top) * 0.2) + t ** 2 * top;
      return [cx + dir * x, y] as const;
    });
  const points = [...side(-1), ...side(1).reverse().slice(1)];
  const arcs = points.slice(1).map(([x, y], i) => {
    const [px, py] = points[i];
    const size = r(Math.hypot(x - px, y - py) * 0.56);
    return `A${size} ${size} 0 0 1 ${r(x)} ${r(y)}`;
  });
  return `M${cx - half} ${ground}V${spring}${arcs.join("")}V${ground}Z`;
}

/** Star-shaped holes cut in stone. */
function Jali({ id, size, colour, line = 2 }: { id: string; size: number; colour: string; line?: number }) {
  return (
    <pattern id={id} width="24" height="24" patternUnits="userSpaceOnUse" patternTransform={`scale(${size / 24})`}>
      <path d="M12 0L16 8L24 12L16 16L12 24L8 16L0 12L8 8ZM0 0L8 8M24 0L16 8M0 24L8 16M24 24L16 16" fill="none" stroke={colour} strokeWidth={line} />
    </pattern>
  );
}

const DUSK = { fill: "#37346f", stroke: "#6a5fa6", strokeWidth: 1.5, strokeLinejoin: "round" } as const;
const SHADE = "#221f52"; // openings and deep arches
const LIT = "#c99a45"; // small lit windows, dimmer than the mela lights

const pointed = (x: number, half: number, top: number, ground: number) =>
  `M${x - half} ${ground}V${top + half * 1.1}Q${x - half} ${top + half * 0.35} ${x} ${top}Q${x + half} ${top + half * 0.35} ${x + half} ${top + half * 1.1}V${ground}Z`;

/** Layer 1, far away: the Taj Mahal, Agra. */
export function TajMahal({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 260 150" preserveAspectRatio="xMidYMax meet">
      <g {...DUSK}>
        {[[16, 34, 7], [244, 34, 7], [52, 50, 5.5], [208, 50, 5.5]].map(([x, top, w]) => (
          <g key={x}>
            <path d={`M${x - w * 0.6} ${top + 14}L${x - w} 138H${x + w}L${x + w * 0.6} ${top + 14}Z`} />
            <path d={`M${x - w} ${top + 14}H${x + w}M${x - w} ${top + 42}H${x + w}M${x - w - 1} ${top + 72}H${x + w + 1}`} strokeWidth="3" />
            <path d={`M${x - w * 0.8} ${top + 13}Q${x - w} ${top + 3} ${x} ${top - 3}Q${x + w} ${top + 3} ${x + w * 0.8} ${top + 13}Z`} />
          </g>
        ))}
        {[92, 168].map((x) => <path key={x} d={`M${x - 9} 86V72H${x - 12}Q${x - 14} 58 ${x} 49Q${x + 14} 58 ${x + 12} 72H${x + 9}V86Z`} />)}
        <path d="M108 78V64C97 52 102 32 130 13C158 32 163 52 152 64V78Z" />
        <path d="M130 13V2" strokeWidth="2.5" />
        <path d="M76 138V90L82 84H178L184 90V138Z" />
        <path d="M108 138V72H152V138Z" />
        <path d="M2 138H258V150H2Z" />
      </g>
      <g fill={SHADE}>
        <path d={pointed(130, 15, 80, 138)} />
        {[92, 168].map((x) => <path key={x} d={`${pointed(x, 7, 91, 110)}${pointed(x, 7, 115, 138)}`} />)}
      </g>
      <path d={pointed(130, 6, 112, 138)} fill={LIT} />
    </svg>
  );
}

/** Layer 1, far away: the Rumi Darwaza, Lucknow. */
export function RumiDarwaza({ className }: { className: string }) {
  const petals = Array.from({ length: 15 }, (_, i) => {
    const angle = Math.PI * (0.02 + (i / 14) * 0.96);
    return [r(90 - Math.cos(angle) * 58), r(82 - Math.sin(angle) * 54), r((angle * 180) / Math.PI - 90)];
  });
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 180 150" preserveAspectRatio="xMidYMax meet">
      <g {...DUSK}>
        {[14, 166].map((x) => (
          <g key={x}>
            <path d={`M${x - 11} 150V74H${x + 11}V150Z`} />
            <path d={`M${x - 13} 74H${x + 13}M${x - 12} 108H${x + 12}`} strokeWidth="3" />
            <path d={`M${x - 9} 73Q${x - 13} 58 ${x} 50Q${x + 13} 58 ${x + 9} 73ZM${x} 50V43`} />
          </g>
        ))}
        {petals.map(([x, y, turn], i) => <path key={i} d="M-4 3L-3 -9Q0 -17 3 -9L4 3Z" transform={`translate(${x} ${y}) rotate(${turn})`} />)}
        <path d="M32 150V84A58 54 0 0 1 148 84V150Z" />
        <path d="M78 28V16H102V28ZM76 16Q78 5 90 1Q102 5 104 16Z" />
      </g>
      <path d={pointed(90, 45, 40, 150)} fill={SHADE} stroke="#6a5fa6" strokeWidth="1.5" />
      <g fill="none" stroke="#6a5fa6" strokeWidth="1.5">
        <path d={pointed(90, 37, 52, 150)} />
        <path d="M53 98H127M90 52V84M72 64L78 88M108 64L102 88" />
      </g>
      <path d="M53 104H127V150H53Z" {...DUSK} />
      <path d={`${pointed(90, 13, 110, 150)}${pointed(64, 7, 120, 150)}${pointed(116, 7, 120, 150)}`} fill={LIT} />
    </svg>
  );
}

/** Layer 1, far away: the ghats of Varanasi, with temples, steps, umbrellas and a boat. */
export function VaranasiGhats({ className }: { className: string }) {
  const temple = (x: number, top: number, w: number) => (
    <g key={x}>
      <path d={`M${x - w} 96V84C${x - w} ${top + 34} ${x - w * 0.5} ${top + 14} ${x - 3} ${top}H${x + 3}C${x + w * 0.5} ${top + 14} ${x + w} ${top + 34} ${x + w} 84V96Z`} />
      <path d={`M${x} ${top}V${top - 12}M${x} ${top - 12}L${x + 11} ${top - 8}L${x} ${top - 4}`} />
      <path d={`M${x - w * 0.4} 88Q${x - w * 0.35} ${top + 34} ${x} ${top + 10}Q${x + w * 0.35} ${top + 34} ${x + w * 0.4} 88`} fill="none" />
    </g>
  );
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 330 150" preserveAspectRatio="xMidYMax meet">
      <g {...DUSK}>
        {temple(106, 18, 19)}
        {temple(140, 42, 13)}
        {temple(238, 28, 17)}
        {temple(74, 48, 12)}
        <path d="M4 104V58H12V52H22V58H34V52H44V58H56V104ZM160 104V62H168V56H178V62H190V56H200V62H212V104ZM264 104V50H274V44H284V50H298V44H308V50H322V104Z" />
        {[96, 104, 112, 120, 128].map((y, i) => <path key={y} d={`M${8 - i * 2} ${y}H${322 + i * 2}V${y + 8}H${8 - i * 2}Z`} />)}
        <path d="M0 136H330V150H0Z" fill={SHADE} />
      </g>
      <g fill="#6a5fa6">
        {[[46, 108], [92, 120], [186, 110], [250, 121], [296, 108]].map(([x, y]) => <path key={x} d={`M${x - 13} ${y}Q${x} ${y - 14} ${x + 13} ${y}ZM${x - 0.8} ${y}H${x + 0.8}V${y + 11}H${x - 0.8}Z`} />)}
        <path d="M128 134Q134 143 146 144H186Q200 143 206 130Q196 138 184 138H148Q136 138 128 134Z" />
      </g>
      <g fill={LIT}>
        {[16, 30, 44, 172, 186, 200, 278, 293, 308].map((x) => <path key={x} d={pointed(x, 3, 68, 80)} />)}
      </g>
    </svg>
  );
}

/** A small clay lamp. */
export function Diya() {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40">
      <circle cx="20" cy="16" r="16" fill="#F6C33D" opacity="0.16" />
      <path d="M20 23Q12 15 20 4Q28 15 20 23Z" fill="#ffcf5c" />
      <path d="M20 22Q17 17 20 11Q23 17 20 22Z" fill="#fff6d5" />
      <path d="M4 22Q20 28 36 22Q33 36 20 36Q7 36 4 22Z" fill="#B84420" />
      <path d="M7 27Q20 33 33 27" fill="none" stroke="#F6C33D" strokeWidth="1.6" strokeDasharray="2 2.5" />
    </svg>
  );
}

/** Layer 2: the courtyard wall. One bay is drawn and repeated, so it fits any width. */
export function CourtyardWall({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" className={className} width="100%" height="460">
      <defs>
        <linearGradient id="wall" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#3b2a5e" />
          <stop offset="0.55" stopColor="#7a3a4a" />
          <stop offset="1" stopColor="#B84420" />
        </linearGradient>
        <radialGradient id="inside" cx="0.5" cy="0.75" r="0.75">
          <stop offset="0" stopColor="#ffd97a" />
          <stop offset="0.5" stopColor="#D95B32" />
          <stop offset="1" stopColor="#4a2350" />
        </radialGradient>
        <Jali id="jali" size={18} colour="#5a2545" line={3.4} />
        <pattern id="bay" width="230" height="460" patternUnits="userSpaceOnUse">
          <path d="M8 26V12Q23 -8 38 12V26ZM54 26V12Q69 -8 84 12V26ZM100 26V12Q115 -8 130 12V26ZM146 26V12Q161 -8 176 12V26ZM192 26V12Q207 -8 222 12V26Z" fill="#4a3168" />
          <path d="M0 24H230V460H0Z" fill="url(#wall)" />
          <path d="M0 24H230V32H0ZM0 160H230V170H0Z" fill="#8f4a55" />
          <path d="M0 38H230M0 176H230" stroke="#F6C33D" strokeOpacity="0.55" strokeWidth="2" strokeDasharray="3 7" />
          {[58, 172].map((x) => (
            <g key={x}>
              <path d={`M${x - 36} 146H${x + 36}V154H${x - 36}Z`} fill="#8f4a55" />
              <path d={archPath(x, 28, 58, 92, 146, 4)} fill="#F6C33D" />
              <path d={archPath(x, 28, 58, 92, 146, 4)} fill="url(#jali)" stroke="#9c5260" strokeWidth="4" />
            </g>
          ))}
          <path d={archPath(115, 84, 192, 290, 460)} fill="url(#inside)" stroke="#a85a58" strokeWidth="9" />
          <path d={archPath(115, 84, 192, 290, 460)} fill="none" stroke="#F6C33D" strokeOpacity="0.6" strokeWidth="1.5" />
          <path d={archPath(115, 50, 268, 330, 460, 4)} fill="#ffe7a3" opacity="0.55" />
          <path d="M0 176H12V460H0ZM218 176H230V460H218Z" fill="#8f4a55" />
          <circle cx="24" cy="206" r="9" fill="none" stroke="#F6C33D" strokeOpacity="0.55" strokeWidth="2" />
          <circle cx="206" cy="206" r="9" fill="none" stroke="#F6C33D" strokeOpacity="0.55" strokeWidth="2" />
        </pattern>
      </defs>
      <rect width="100%" height="460" fill="url(#bay)" />
    </svg>
  );
}

const BULBS = ["#ffe9a8", "#F6C33D", "#ff9d73", "#ffe9a8", "#8fe3d6", "#ff9cc4"];

/** Layer 3: one string of lights. `part` draws the wire, or one of two groups of glowing bulbs. */
export function LightString({ part, className = "" }: { part: "wire" | "odd" | "even"; className?: string }) {
  const swags = 6;
  const wide = 1680 / swags;
  const at = (swag: number, t: number) => [r((swag + t) * wide), r(10 + 4 * 62 * t * (1 - t))] as const;
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 1680 100" preserveAspectRatio="xMidYMin slice">
      {Array.from({ length: swags }, (_, swag) =>
        part === "wire" ? (
          <path key={swag} d={`M${swag * wide} 10Q${(swag + 0.5) * wide} 134 ${(swag + 1) * wide} 10`} fill="none" stroke="#0c0d26" strokeWidth="2" />
        ) : null,
      )}
      {Array.from({ length: swags * 9 }, (_, i) => {
        const [x, y] = at(Math.floor(i / 9), ((i % 9) + 0.5) / 9);
        const colour = BULBS[i % BULBS.length];
        if (part === "wire") return <circle key={i} cx={x} cy={y + 6} r="4" fill={colour} opacity="0.55" />;
        if ((i % 2 === 0) !== (part === "even")) return null;
        return (
          <g key={i} fill={colour}>
            <circle cx={x} cy={y + 6} r="15" opacity="0.2" />
            <circle cx={x} cy={y + 6} r="5" />
          </g>
        );
      })}
    </svg>
  );
}

/** A hanging brass lantern. Its light is a separate element, so only the light flickers. */
export function Lantern({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 80 240">
      <path d="M40 0V92" stroke="#D9A21B" strokeWidth="2" strokeDasharray="6 3" />
      <path d="M40 84a8 8 0 1 0 .1 0M40 98C46 112 66 112 70 130H10C14 112 34 112 40 98Z" fill="#D9A21B" />
      <path d="M14 130H66L72 160L62 200H18L8 160Z" fill="#ffcf5c" />
      <path d="M14 130H66L72 160L62 200H18L8 160ZM30 130L26 160L32 200M50 130L54 160L48 200M8 160H72" fill="none" stroke="#7a3a1c" strokeWidth="3.5" />
      <path d="M40 140L48 156L40 186L32 156Z" fill="#fff6d5" />
      <path d="M16 200H64L54 212H26ZM37 212H43V222H37Z" fill="#D9A21B" />
      <path d="M40 222V240M36 222L33 236M44 222L47 236" stroke="#D83F7D" strokeWidth="3" />
    </svg>
  );
}

/** Layer 5: the near arch that frames the courtyard. Drawn for the left side; CSS flips it for the right. */
export function FrameCorner({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 420 420">
      <defs>
        <Jali id="frame-jali" size={26} colour="#5a4a94" line={2.4} />
      </defs>
      <path d="M0 0H420V26A44 44 0 0 0 346 52A44 44 0 0 0 274 86A44 44 0 0 0 206 130A46 46 0 0 0 146 188A46 46 0 0 0 100 260A48 48 0 0 0 70 344V420H0Z" fill="#14163a" stroke="#D9A21B" strokeWidth="4" />
      <path d="M0 0H330L300 44Q200 90 132 150Q76 210 52 300L0 330Z" fill="url(#frame-jali)" />
      <g transform="translate(86 86)">
        <circle r="40" fill="#14163a" stroke="#D9A21B" strokeWidth="3" />
        {Array.from({ length: 8 }, (_, i) => (
          <path key={i} d="M0 -8Q12 -22 0 -34Q-12 -22 0 -8Z" fill={i % 2 ? "#D83F7D" : "#D95B32"} transform={`rotate(${i * 45})`} />
        ))}
        <circle r="7" fill="#F6C33D" />
      </g>
    </svg>
  );
}

/** Marigold flowers on a thread. */
export function Garland({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 24 260">
      {Array.from({ length: 13 }, (_, i) => (
        <g key={i} transform={`translate(12 ${10 + i * 19})`}>
          <circle r="10" fill={i % 3 === 2 ? "#D95B32" : "#F6C33D"} />
          <circle r="6" fill="none" stroke={i % 3 === 2 ? "#B84420" : "#D9A21B"} strokeWidth="3" strokeDasharray="3 2" />
        </g>
      ))}
    </svg>
  );
}

/** A woven runner on the courtyard floor, narrower where it is far away. */
export function FloorRunner({ className }: { className: string }) {
  const y = (t: number) => r(t * t * 200); // lines come closer together far away
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 800 200" preserveAspectRatio="none">
      <path d="M260 0H540L800 200H0Z" fill="#8f2f3a" />
      {[0.22, 0.34, 0.45, 0.55, 0.64, 0.73, 0.81, 0.89, 0.96].map((t, i) => ( // zigzag rows, as in a dhurrie
        <path
          key={t}
          d={`M${r(290 - 1.2 * y(t))} ${y(t)}${Array.from({ length: 24 }, (_, n) => `L${r(290 - 1.2 * y(t) + ((n + 1) / 24) * (220 + 2.4 * y(t)))} ${r(y(t) + (n % 2 ? 0 : t * 11))}`).join("")}`}
          fill="none"
          stroke={["#F6C33D", "#1E8C7F", "#D95B32"][i % 3]}
          strokeWidth={1 + t * 4}
        />
      ))}
      <path d="M268 0L22 200M532 0L778 200" stroke="#F6C33D" strokeWidth="7" />
      <path d="M284 0L70 200M516 0L730 200" stroke="#1E8C7F" strokeWidth="5" />
    </svg>
  );
}

export type Craft = "carpets" | "brass" | "chikankari" | "silk" | "pottery" | "wood";

const CLOTH: Record<Craft, [string, string]> = {
  carpets: ["#B84420", "#F6C33D"],
  brass: ["#1C1F4A", "#D9A21B"],
  chikankari: ["#156B61", "#FAF4E8"],
  silk: ["#a82a5d", "#F6C33D"],
  pottery: ["#2f4a9a", "#FAF4E8"],
  wood: ["#2E6B47", "#E5D7BE"],
};

const pot = (x: number, y: number, s: number, colour: string, band: string) => (
  <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-9 -44H9L7 -36C26 -30 26 -6 10 0H-10C-26 -6 -26 -30 -7 -36Z" fill={colour} />
    <path d="M-20 -21H20M-17 -12H17" stroke={band} strokeWidth="3" strokeDasharray="4 3" />
    <path d="M-10 -44H10" stroke={band} strokeWidth="4" />
  </g>
);

const GOODS: Record<Craft, ReactNode> = {
  carpets: (
    <>
      <path d="M52 66H148V156H52Z" fill="#8f2f3a" />
      <path d="M58 72H142V150H58Z" fill="none" stroke="#F6C33D" strokeWidth="4" strokeDasharray="6 4" />
      <path d="M66 80H134V142H66Z" fill="#1C1F4A" />
      <path d="M100 84L128 111L100 138L72 111Z" fill="#D95B32" stroke="#F6C33D" strokeWidth="3" />
      <path d="M100 97L114 111L100 125L86 111Z" fill="#FAF4E8" />
      <circle cx="100" cy="111" r="5" fill="#1E8C7F" />
      <path d="M54 156V163M62 156V163M70 156V163M78 156V163M86 156V163M94 156V163M102 156V163M110 156V163M118 156V163M126 156V163M134 156V163M142 156V163" stroke="#FAF4E8" strokeWidth="2.5" />
      {[[28, "#1E8C7F"], [172, "#D83F7D"]].map(([x, colour]) => (
        <g key={x}>
          <path d={`M${Number(x) - 11} 96H${Number(x) + 11}V172H${Number(x) - 11}Z`} fill={String(colour)} />
          <path d={`M${Number(x) - 11} 108H${Number(x) + 11}M${Number(x) - 11} 160H${Number(x) + 11}`} stroke="#F6C33D" strokeWidth="4" />
          <ellipse cx={x} cy="96" rx="11" ry="5" fill="#FAF4E8" />
          <ellipse cx={x} cy="96" rx="5" ry="2" fill={String(colour)} />
        </g>
      ))}
    </>
  ),
  brass: (
    <>
      <circle cx="100" cy="100" r="34" fill="#D9A21B" />
      <circle cx="100" cy="100" r="25" fill="none" stroke="#fff0b8" strokeWidth="3" strokeDasharray="5 4" />
      <path d="M100 80L105 95L120 100L105 105L100 120L95 105L80 100L95 95Z" fill="#fff0b8" />
      {pot(44, 172, 1.25, "#F6C33D", "#a86b12")}
      {pot(156, 172, 1.25, "#F6C33D", "#a86b12")}
      <path d="M78 160Q100 182 122 160L132 156Q124 176 104 176V172H96V176Q76 176 68 156Z" fill="#D9A21B" />
      <path d="M100 160Q92 150 100 138Q108 150 100 160Z" fill="#fff6d5" />
    </>
  ),
  chikankari: (
    <>
      <path d="M100 62Q100 54 106 54" fill="none" stroke="#FAF4E8" strokeWidth="3" />
      <path d="M84 66L100 76L116 66L150 84L142 106L126 100L132 170H68L74 100L58 106L50 84Z" fill="#fffdf9" />
      <path d="M100 78V116M74 160H126M72 152H128M56 96L68 91M144 96L132 91" stroke="#7fb8ae" strokeWidth="2.5" strokeDasharray="3 3" />
      {[[88, 128], [112, 128], [100, 142]].map(([x, y]) => <path key={x} d={`M${x} ${y - 7}V${y + 7}M${x - 7} ${y}H${x + 7}M${x - 5} ${y - 5}L${x + 5} ${y + 5}M${x + 5} ${y - 5}L${x - 5} ${y + 5}`} stroke="#7fb8ae" strokeWidth="2" />)}
      {[24, 176].map((x) => <path key={x} d={`M${x - 12} 72H${x + 12}V150Q${x} 160 ${x - 12} 150Z`} fill={x < 100 ? "#E3F3F0" : "#FCE8F0"} />)}
      <path d="M14 142H34M166 142H186" stroke="#7fb8ae" strokeWidth="4" strokeDasharray="2 4" />
    </>
  ),
  silk: (
    <>
      {["#D83F7D", "#1E8C7F", "#D95B32", "#5b3a9a", "#C83E2B"].map((colour, i) => (
        <g key={colour} transform={`translate(${14 + i * 36} 0)`}>
          <path d="M0 68H28V160Q14 168 0 160Z" fill={colour} />
          <path d="M9 68V162M19 68V162" stroke="#14163a" strokeOpacity="0.3" strokeWidth="2" />
          <path d="M0 148H28" stroke="#F6C33D" strokeWidth="10" />
          <path d="M0 148H28" stroke="#fff0b8" strokeWidth="3" strokeDasharray="3 3" />
          <path d="M14 82V136" stroke="#F6C33D" strokeWidth="5" strokeDasharray="1 11" strokeLinecap="round" />
        </g>
      ))}
    </>
  ),
  pottery: (
    <>
      <path d="M20 116H180V122H20Z" fill="#7a4526" />
      {pot(46, 116, 0.95, "#FAF4E8", "#2f4a9a")}
      {pot(100, 116, 1.05, "#1E8C7F", "#FAF4E8")}
      {pot(154, 116, 0.95, "#5f7fd6", "#FAF4E8")}
      {pot(36, 172, 1.05, "#D95B32", "#FAF4E8")}
      {pot(100, 172, 1.05, "#5f7fd6", "#FAF4E8")}
      {pot(164, 172, 1.05, "#FAF4E8", "#2f4a9a")}
    </>
  ),
  wood: (
    <>
      <path d="M58 64H142V146H58Z" fill="#9a5a2c" stroke="#d99a5b" strokeWidth="4" />
      <path d="M100 72L108 97L133 105L108 113L100 138L92 113L67 105L92 97ZM68 74L92 97M132 74L108 97M68 136L92 113M132 136L108 113" fill="none" stroke="#f0c48c" strokeWidth="4" />
      <path d="M22 148Q22 136 34 136H76Q88 136 88 148V172H22ZM112 148Q112 136 124 136H166Q178 136 178 148V172H112Z" fill="#7a4526" />
      <path d="M22 150H88M112 150H178" stroke="#f0c48c" strokeWidth="3" strokeDasharray="5 4" />
      <circle cx="55" cy="160" r="4" fill="#F6C33D" />
      <circle cx="145" cy="160" r="4" fill="#F6C33D" />
    </>
  ),
};

/** Layer 4: one stall with its goods. */
export function StallArt({ craft, className }: { craft: Craft; className?: string }) {
  const [one, two] = CLOTH[craft];
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 200 214">
      <path d="M12 40H188V174H12Z" fill="#2a1836" />
      <path d="M12 40H188V174H12Z" fill={craft === "carpets" ? "#ffb54a" : "#D95B32"} opacity={craft === "carpets" ? 0.62 : 0.3} />
      {GOODS[craft]}
      <path d="M6 30H14V212H6ZM186 30H194V212H186Z" fill="#5f3218" />
      <path d="M2 172H198V184H2Z" fill="#a4612f" />
      <path d="M8 184H192V212H8Z" fill="#6b3a1f" />
      <path d="M8 198H192" stroke="#F6C33D" strokeOpacity="0.6" strokeWidth="6" strokeDasharray="2 10" strokeLinecap="round" />
      {Array.from({ length: 8 }, (_, i) => {
        const x = i * 25;
        const top = 22 + i * 19.5;
        return <path key={i} d={`M${top} 4H${top + 19.5}L${x + 25} 44A12.5 12.5 0 0 1 ${x} 44Z`} fill={i % 2 ? two : one} />;
      })}
      <path d="M20 4H180" stroke="#F6C33D" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}
