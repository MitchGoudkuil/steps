// Alle tekeningen van de app, als losse SVG's
// Landschappen: bergen met een lichte en een donkere kant, licht van links
const pg=(pts,c)=>`<path d="M${pts.map(p=>p.map(n=>n.toFixed(1)).join(' ')).join('L')}Z" fill="${c}"/>`;
const peak=(x,y,w,b,[lit,dark,snow,shade])=>{
 const at=l=>l.map(([a,t])=>[x+w*a,y+(b-y)*t]),top=[x,y];
 const L=at([[-.2,.2],[-.32,.4],[-.62,.62],[-1,1]]),R=at([[.16,.17],[.42,.4],[.6,.7],[1,1]]),M=at([[.05,.22],[-.06,.45],[.12,.7],[0,1]]);
 return pg([top,...L,...[...M].reverse()],lit)+pg([top,...R,...[...M].reverse()],dark)
 +pg([top,...at([[-.2,.2],[-.32,.4],[-.23,.34],[-.17,.52],[-.1,.35],[-.05,.43],[.05,.22]])],snow)
 +pg([top,...at([[.16,.17],[.3,.29],[.22,.31],[.16,.48],[.09,.33],[.05,.22]])],shade)};
const pine=(x,y,s,a,b)=>[0,1,2].map(i=>{const t=y-s*(1-i*.24),u=t+s*.44,w=s*(.15+i*.07);return pg([[x,t],[x-w,u],[x,u-s*.05]],a)+pg([[x,t],[x+w,u],[x,u-s*.05]],b)}).join('')+`<path d="M${x-s*.03} ${y-s*.1}h${s*.06}v${s*.14}h${-s*.06}z" fill="${b}"/>`;
const cloud=(x,y,s,c)=>`<path transform="translate(${x} ${y})scale(${s})" d="M0 30C-16 30-16 12 0 12C2-6 28-10 36 4C46-10 74-6 76 10C92 4 106 14 102 24C100 30 94 30 88 30Z" fill="${c}"/>`;
const hut=(x,y,s,n)=>`<g transform="translate(${x} ${y})scale(${s})"><path d="M0 0V-22L16-38L32-22V0Z" fill="${n?'#6b3a55':'#c9604a'}"/><path d="M32 0V-22L58-26V0Z" fill="${n?'#4a2b4c':'#8f3f42'}"/><path d="M-4-20L16-42L44-46L62-25L34-20L16-37L0-19Z" fill="${n?'#a9a6dc':'#fff'}"/><path d="M11-18h10v11H11zM40-17h9v9h-9z" fill="${n?'#ffd782':'#ffe9b8'}"/></g>`;
const hiker=(x,y,s)=>`<g transform="translate(${x} ${y})scale(${s})"><path d="M-22 2L70 12L14 14Z" fill="#3a3474" opacity=".35"/>
<path d="M-13-46L-17-4H-6L-1-36L6-4H17L13-46Z" fill="#2c2b52"/><path d="M-19-6h14v7h-17zM5-6h12l5 7H5z" fill="#1d1b38"/>
<path d="M-18-88C-20-100 18-100 18-88L16-42H-17Z" fill="#3f4f9a"/><path d="M14-90C24-88 30-70 38-62L33-56C22-62 16-72 13-78Z" fill="#33417f"/><path d="M36-68L44 2" stroke="#59462f" stroke-width="2.5"/><circle cx="36" cy="-60" r="4" fill="#f0b793"/>
<rect x="-19" y="-91" width="32" height="42" rx="9" fill="#d9583f"/><path d="M4-91h1a8 8 0 0 1 8 8v26a8 8 0 0 1-8 8H1Z" fill="#a83c36"/><rect x="-14" y="-70" width="20" height="15" rx="4" fill="#ee7a55"/><rect x="-20" y="-101" width="34" height="11" rx="5.5" fill="#f2c063"/>
<circle cx="1" cy="-111" r="10" fill="#f0b793"/><path d="M-11-110C-12-128 14-128 13-110Z" fill="#f6b93f"/><rect x="-12" y="-113" width="26" height="6" rx="3" fill="#dd9426"/><circle cx="1" cy="-125" r="4" fill="#fff3d6"/></g>`;
const tent=(x,y,s,lit)=>`<g transform="translate(${x} ${y})scale(${s})">${lit?'<ellipse cx="8" cy="0" rx="95" ry="15" fill="#ffc774" opacity=".25"/>':''}<path d="M-52 0L-8-58L22 0Z" fill="${lit?'#ffb454':'#7d74c4'}"/><path d="M-8-58L42-50L66 0H22Z" fill="${lit?'#d9583f':'#4d4690'}"/><path d="M-26 0L-9-44L2 0Z" fill="${lit?'#fff0bd':'#37316f'}"/>
${lit?'<g transform="translate(-92 0)"><path d="M-12 0L12-6M-12-6L12 0" stroke="#5b3242" stroke-width="5" stroke-linecap="round"/><path d="M-10-4C-14-18-2-20 0-34C8-24 14-16 9-4Z" fill="#ff8b42"/><path d="M-5-4C-6-12 0-14 1-20C5-14 7-10 4-4Z" fill="#ffe08a"/></g>':''}</g>`;
const pal={
 night:{sky:['#1b1a4a','#5a4f9e','#a884c4'],c:'#8379c2',far:['#6a62ad','#574f98','#b9b2ea','#8f87cc'],mid:['#4f4990','#3c3776','#d6d1f7','#928ad0'],hill:'#34306b',snow:'#5d579f',front:'#26234f',pine:['#25234f','#1a183c']},
 day:{sky:['#7c93ec','#b9c4fb','#ffe3dc'],c:'#fff',far:['#b9b3ee','#a29be0','#fff','#dcd8fb'],mid:['#8780c8','#615aa6','#fff','#c6c3f0'],hill:'#8f8bd0',snow:'#eef0ff',front:'#c9cbf3',pine:['#5a63a8','#3e4386']},
 mint:{sky:['#8fd0c4','#cdebd4','#fff0cf'],c:'#fff',far:['#a5d6c8','#86c2b8','#fff','#d5eee4'],mid:['#5fa7a2','#3f8285','#f4fffa','#b7dfd8'],hill:'#4e9290',snow:'#d9f1e6',front:'#a4d3c8',pine:['#2f7272','#1f5559']},
 rose:{sky:['#a99be4','#e3bfe6','#ffd9cf'],c:'#fff',far:['#c9b2e4','#b29ad6','#fff','#ead9f5'],mid:['#9279bf','#6d579e','#fff4fa','#cdb8e6'],hill:'#7b68b0',snow:'#f3e4f6',front:'#cdb6e2',pine:['#5b4a92','#43366f']}};
let uid=0;
export const scene=(k,what,fit='YMax')=>{const c=pal[k],n=k==='night',id='g'+uid++,star=[[30,40],[80,82],[120,28],[160,70],[205,36],[330,30],[345,110],[60,130],[300,140],[235,96]];
 return `<svg class="scene" viewBox="0 0 360 400" preserveAspectRatio="xMid${fit} slice" aria-hidden="true"><defs><linearGradient id="${id}" x2="0" y2="1">${c.sky.map((x,i)=>`<stop offset="${i*.36}" stop-color="${x}"/>`).join('')}</linearGradient></defs>
<path d="M0 0h360v400H0z" fill="url(#${id})"/>${n?star.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${1+i%3*.6}" fill="#fff"/>`).join(''):''}
<circle cx="${n?272:118}" cy="${n?134:176}" r="48" fill="#fff" opacity=".18"/><circle cx="${n?272:118}" cy="${n?134:176}" r="30" fill="${n?'#fff1c9':'#fffbe9'}"/>${n?'<circle cx="262" cy="128" r="5" fill="#ecd9a5"/><circle cx="281" cy="143" r="7" fill="#ecd9a5"/>':''}
<g opacity="${n?.45:.9}">${cloud(20,118,.9,c.c)+cloud(236,82,1,c.c)}</g>
${peak(62,178,104,320,c.far)+peak(318,158,120,320,c.far)+peak(196,132,130,330,c.mid)+peak(290,212,96,330,c.mid)+peak(22,232,92,335,c.mid)}
<path d="M0 300C60 276 120 304 190 292S310 270 360 292V400H0Z" fill="${c.hill}"/>
${[8,34,58,250,274,300,326,350].map((x,i)=>pine(x,312+i%3*5,40+i%4*9,...c.pine)).join('')}
<path d="M0 322C80 300 150 334 230 318S330 312 360 322V400H0Z" fill="${c.snow}"/>
${what==='hut'?hut(62,342,1,n)+hut(128,332,.7,n):''}
<path d="M0 372C90 344 210 392 360 354V400H0Z" fill="${c.front}"/>
${what==='hiker'?hiker(150,378,1.12):what==='tent'?tent(196,366,1.05,true):what==='sleep'?tent(196,366,1.05,false):''}
${pine(-2,402,120,...c.pine)+pine(344,404,138,...c.pine)}</svg>`};
export const pic=(k,w,cls,inner='')=>`<div class="pic ${cls}">${scene(k,w)}${inner}</div>`;
export const arrow='<svg viewBox="0 0 30 12" aria-hidden="true"><path d="M0 6H28M22 1L28 6L22 11" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
// Tegels voor de lijsten: boodschappentas en klembord
export const still=(k,day)=>{const id='g'+uid++,buy=k==='Kopen',[a,b,t1,t2]=day?(buy?['#a9dcd0','#e3f3e2','#3b8583','#2f7272']:['#c9b8f0','#fbdde6','#6d5aa8','#5b4a92']):['#3a3780','#6a5fae','#4a458c','#353170'];
return `<svg class="scene" viewBox="0 0 180 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
<path d="M0 0h180v190H0z" fill="url(#${id})"/><circle cx="92" cy="66" r="58" fill="#fff" opacity="${day?.35:.1}"/><path d="M0 122h180v68H0z" fill="${t1}"/><path d="M0 134h180v56H0z" fill="${t2}"/>
${buy?`<ellipse cx="92" cy="130" rx="70" ry="7" fill="#17153a" opacity=".25"/>
<path d="M66 62L60 26L80 20L88 62Z" fill="#f6b93f"/><path d="M80 20L88 62H80L72 23Z" fill="#dd9426"/>
<path d="M98 60V34h5V22h10v12h5V60Z" fill="#6fb7c9"/><path d="M110 22h3v12h5V60h-8Z" fill="#4a8fa8"/><path d="M102 16h12v7h-12z" fill="#fff"/>
<path d="M50 50H112V130H46Z" fill="#e4684a"/><path d="M112 50L130 60L134 130H112Z" fill="#a83c36"/><path d="M50 50H112V58H49.5Z" fill="#f28a66"/>
<path d="M66 68V54C66 34 96 34 96 54V68" fill="none" stroke="#fff3dc" stroke-width="4.5" stroke-linecap="round"/><circle cx="66" cy="69" r="3.5" fill="#fff3dc"/><circle cx="96" cy="69" r="3.5" fill="#fff3dc"/>
<path d="M120 98H146V130H120Z" fill="#8f86e8"/><path d="M146 98L158 103V130H146Z" fill="#5f55b5"/><path d="M130 98h7v32h-7z" fill="#ffe08a"/><path d="M133 98C120 96 122 84 133 97C144 84 148 96 133 98Z" fill="#ffe08a"/>`
:`<ellipse cx="94" cy="130" rx="66" ry="7" fill="#17153a" opacity=".25"/>
<g transform="rotate(-5 88 80)"><rect x="50" y="22" width="78" height="108" rx="9" fill="#8f4a3d"/><rect x="46" y="22" width="78" height="108" rx="9" fill="#d9774f"/><rect x="53" y="32" width="64" height="91" rx="4" fill="#fffaf0"/><path d="M103 32h10a4 4 0 0 1 4 4v83a4 4 0 0 1-4 4H94Z" fill="#ece4f2"/>
<rect x="68" y="15" width="34" height="15" rx="5" fill="#5f55b5"/><circle cx="85" cy="16" r="6" fill="#8f86e8"/><circle cx="85" cy="16" r="2.5" fill="#fffaf0"/>
${[46,66,86].map((y,i)=>`<rect x="60" y="${y-6}" width="13" height="13" rx="4" fill="${i<2?'#4fa58f':'#fff'}" stroke="#4fa58f" stroke-width="2"/>${i<2?`<path d="M63 ${y}l3 3.5l5-6" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`:''}<rect x="79" y="${y-2.5}" width="${[30,24,28][i]}" height="5" rx="2.5" fill="#8d86b8"/>`).join('')}</g>
<g transform="translate(140 36)rotate(18)"><path d="M-6 0H0V70H-6Z" fill="#ffd05e"/><path d="M0 0H6V70H0Z" fill="#e5a02f"/><path d="M-6 70H6L0 86Z" fill="#ffe9c9"/><path d="M-2 81H2L0 86Z" fill="#2b2947"/><rect x="-6" y="-9" width="12" height="9" rx="3" fill="#ee7a8a"/><path d="M-6-2H6V3H-6Z" fill="#d5d3ea"/></g>`}</svg>`};
