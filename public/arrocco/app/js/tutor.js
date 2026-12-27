// Il maestro Fulvio: spiega perché una mossa è giusta, valida o sbagliata. Base di Personas (Draftbit), ricci, barba e tocco disegnati per Arrocco.
import { volto, leggiVolto } from './volti.js';

export const NOME = 'Maestro Fulvio';
const H='#33241f',L='#5a4035';
const cer=(a,f)=>a.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`).join('');
const DIETRO=cer([[18.500,20,4.600],[17.300,25,3],[45.500,20,4.600],[46.700,25,3],[19,14.500,5],[45,14.500,5],[23,10,5.200],[41,10,5.200],[28.500,7.800,5],[35.500,7.300,5.200],[32,12,8],[25,14.500,5],[39,14.500,5]],H)+`<path d="M18 20C18 12 24 8 32 8s14 3 14 12c-1.500-1.500-3-3-5-3.600H23c-2 .6-3.500 2.100-5 3.600Z" fill="${H}"/>`;
const CIUFFI=cer([[21.500,17,3],[26.500,16.300,3],[32,15.800,3],[37.500,16,3],[42.500,17,2.800]],H)
 +`<path d="M29.500 17.500c-2 2.300-1.700 5.300.6 5.600 1.900.2 2.600-1.700 1.300-2.600" fill="none" stroke="${H}" stroke-width="2.100" stroke-linecap="round"/><path d="M34 17.500c1.500 1 1.500 2.900.2 3.500" fill="none" stroke="${H}" stroke-width="1.900" stroke-linecap="round"/>`;
const RICCI=`<g fill="none" stroke="${L}" stroke-width="1.150" stroke-linecap="round"><path d="M20.500 14.500c.4-2.700 4-2.900 4.300-.5.200 1.700-2.100 2-2.300.6"/><path d="M27 9.500c.8-2.600 4.300-2.300 4.300.1 0 1.700-2.300 1.800-2.300.3"/><path d="M35.500 9.300c1-2.400 4.300-1.800 4.100.5-.2 1.600-2.300 1.500-2.200.1"/><path d="M39.800 15.300c.6-2.500 4-2.300 4 .1 0 1.600-2.100 1.700-2.200.3"/><path d="M29.800 15.500c.7-2.300 3.900-2.100 3.900.1 0 1.500-2.100 1.600-2.100.3"/><path d="M17 21.500c.2-1.700 2.300-2 2.800-.7M47 21.500c-.2-1.700-2.300-2-2.800-.7"/></g>`;
const BARBA=`<path d="M18.300 33c.3 8 5.700 14 13.700 14s13.400-6 13.700-14c-1.200 3.200-3 5-5.400 5.300-2.500-1.600-5.200-2-8.300-2s-5.800.4-8.300 2c-2.400-.3-4.200-2.100-5.400-5.300Z" fill="${H}" opacity=".1"/><path d="M27 38.200q5-2.300 10 0" fill="none" stroke="${H}" stroke-width="1.500" stroke-linecap="round" opacity=".3"/>`;
const OREC='<circle cx="48" cy="36.600" r="1.300" fill="#38314a"/><circle cx="47.600" cy="36.200" r=".45" fill="#fff"/>';
const GIACCA='<path d="M22 50 32 64H12c0-7 3-12 10-14ZM42 50 32 64h20c0-7-3-12-10-14Z" fill="#6a4bb0"/><path d="M22 50 32 64l-6-1-6-6zM42 50 32 64l6-1 6-6z" fill="#8a6bd0"/>';
const LENTI='<g fill="#fff" fill-opacity=".22" stroke="#38314a" stroke-width="1.700"><circle cx="25.500" cy="29.300" r="5.300"/><circle cx="38.500" cy="29.300" r="5.300"/><path d="M30.800 28.800q1.200-1 2.400 0" fill="none"/></g>';
const TOCCO='<g transform="rotate(-7 32 10) translate(0 -5)"><path d="M19 11c0 3.200 6 4.600 13 4.600S45 14.200 45 11V8H19z" fill="#38314a"/><path d="M32-.5 56 7 32 14.500 8 7z" fill="#5b5078"/><path d="M32-.5 56 7 32 9 8 7z" fill="#fff" opacity=".1"/><path d="M32 7 50.500 8.800v7" fill="none" stroke="#ffc53d" stroke-width="1.600" stroke-linecap="round"/><path d="M48.700 15.300h3.600l.7 5.700h-5z" fill="#ffc53d"/></g>';
const SOP={ok:'M21.500 24.600q3.700-2.300 7.200-.3M35.300 24.300q3.700-2 7.200.3',val:'M21.500 25.200q3.700-1.700 7.200-.2M35.300 24q3.700-2.500 7.200-.4',ko:'M21.500 26 28.700 24.300M35.300 24.300l7.200 1.700'};
const ful=(u,{t,l}={})=>{const o={...leggiVolto(''),testa:'bald',occhi:u==='ok'?'happy':'open',bocca:u==='ko'?'frown':u==='ok'?'bigSmile':'smile',barba:'',abito:'rounded',pelle:1,capelli:0,maglia:7,sfondo:u==='ok'?2:u==='ko'?0:1};
 const s=decodeURIComponent(volto(o).match(/src="data:image\/svg\+xml,([^"]*)"/)[1]);
 const i=s.indexOf('<g transform="translate(27 37.46)">');
 let q=s.slice(0,i)+BARBA+s.slice(i).replace('</svg>',GIACCA+DIETRO+CIUFFI+RICCI+`<path d="${SOP[u]}" fill="none" stroke="${H}" stroke-width="2" stroke-linecap="round"/>`+OREC+(l?LENTI:'')+(t?TOCCO:'')+'</svg>');
 if(t)q=q.replace(/(<path fill="#[0-9a-f]+" d="M0 0h64v64H0z"\/>)/,'$1<g transform="translate(4.200 8.400) scale(.87)">').replace('</svg>','</g></svg>');
 return q};
const F = {}, faccia = u => F[u] ||= `<img class="av" alt="" draggable="false" src="data:image/svg+xml,${encodeURIComponent(ful(u, { t: 1 }))}">`;
/** Il volto del maestro. u: 'ok' contento, 'val' pensieroso, 'ko' dispiaciuto. */
export const tutor = (u = 'val') => `<div class="tut" role="img" aria-label="${NOME}">${faccia(u)}</div>`;
/** Umore a partire dal giudizio su una mossa. */
export const umore = g => !g || g.k === 'male' ? 'ko' : 'val';
