/**
 * Kerala Bus Simulator — Procedural High-Res Canvas Textures & Liveries
 * Crisp authentic Kerala visuals: Malabar Express, KSRTC Fast Passenger,
 * Sahyadri Tourist (ZedOne), worn NH-66 asphalt, laterite stone, clay tiles,
 * Malayalam + English shop boards & destination boards.
 */

import * as THREE from './vendor/three.module.min.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d') };
}

function finalizeTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true, anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export const LIVERIES = {
  malabar: {
    id: 'malabar',
    name: 'Malabar Express',
    subtitle: 'Private Tourist • KL-11-AB-2026',
    routeMal: 'കോഴിക്കോട് ⇄ വയനാട്',
    routeEng: 'KOZHIKODE • WAYANAD',
    badge: 'MALABAR',
    tagline: 'KING OF NH-66',
    primary: '#a5101b',
    secondary: '#d91f26',
    accent: '#ffc424',
    accent2: '#00e5ff',
    stripe: '#141418',
    roof: '#f4f4f6',
    cabinLed: '#3df5ff',
    plate: 'KL 11 AB 2026',
    hornMode: 1
  },
  ksrtc: {
    id: 'ksrtc',
    name: 'KSRTC Fast Passenger',
    subtitle: 'ആനവണ്ടി • State Transport',
    routeMal: 'കോഴിക്കോട് ⇄ കൽപ്പറ്റ',
    routeEng: 'FAST PASSENGER',
    badge: 'KSRTC',
    tagline: 'SAFE & PUNCTUAL',
    primary: '#9e191e',
    secondary: '#bd1e24',
    accent: '#f5b800',
    accent2: '#fff2b2',
    stripe: '#f5b800',
    roof: '#f5b800',
    cabinLed: '#ffd166',
    plate: 'KL 15 A 7742',
    hornMode: 2
  },
  sahyadri: {
    id: 'sahyadri',
    name: 'Sahyadri ZedOne',
    subtitle: 'Luxury Coach • KL-07-CD-9090',
    routeMal: 'കൊച്ചി ⇄ വയനാട്',
    routeEng: 'LUXURY TOURIST',
    badge: 'SAHYADRI',
    tagline: 'QUEEN OF HILLS',
    primary: '#0c2c3d',
    secondary: '#12536b',
    accent: '#ff7a18',
    accent2: '#63f5b5',
    stripe: '#081b25',
    roof: '#e7f1f4',
    cabinLed: '#ff9233',
    plate: 'KL 07 CD 9090',
    hornMode: 0
  },
  glb_state: {
    id: 'glb_state',
    name: 'Aanavandi GLB',
    subtitle: 'Imported 3D State Transport Model',
    routeMal: 'കോഴിക്കോട് ⇄ താമരശ്ശേരി',
    routeEng: 'STATE TRANSPORT',
    badge: 'GLB BUS',
    tagline: 'IMPORTED MODEL',
    primary: '#9e191e',
    secondary: '#bd1e24',
    accent: '#f5b800',
    accent2: '#ffffff',
    stripe: '#f5b800',
    roof: '#e5e5e5',
    cabinLed: '#ffd166',
    plate: 'KL 15 4410',
    hornMode: 2,
    useGlb: true
  }
};

export function createRoadTextures() {
  const { c, ctx } = makeCanvas(512, 1024);

  // Rich asphalt base
  ctx.fillStyle = '#25292d';
  ctx.fillRect(0, 0, 512, 1024);

  // Subtle asphalt aggregate grain
  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 1024;
    const v = 28 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Worn tire tracks on left & right lanes
  const tracks = [110, 185, 326, 400];
  tracks.forEach((tx) => {
    const grad = ctx.createLinearGradient(tx - 24, 0, tx + 24, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, 'rgba(12,14,16,0.38)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(tx - 24, 0, 48, 1024);
  });

  // Kerala red-laterite dirt shoulders at extreme edges
  const leftShoulder = ctx.createLinearGradient(0, 0, 34, 0);
  leftShoulder.addColorStop(0, '#7c3f26');
  leftShoulder.addColorStop(0.7, '#643722');
  leftShoulder.addColorStop(1, 'rgba(37,41,45,0)');
  ctx.fillStyle = leftShoulder;
  ctx.fillRect(0, 0, 34, 1024);

  const rightShoulder = ctx.createLinearGradient(478, 0, 512, 0);
  rightShoulder.addColorStop(0, 'rgba(37,41,45,0)');
  rightShoulder.addColorStop(0.3, '#643722');
  rightShoulder.addColorStop(1, '#7c3f26');
  ctx.fillStyle = rightShoulder;
  ctx.fillRect(478, 0, 34, 1024);

  // Crisp white edge lines
  ctx.fillStyle = 'rgba(238,240,234,0.88)';
  ctx.fillRect(36, 0, 8, 1024);
  ctx.fillRect(468, 0, 8, 1024);

  // Double dashed golden-yellow Kerala NH center line
  ctx.fillStyle = 'rgba(244,193,48,0.92)';
  for (let y = 0; y < 1024; y += 128) {
    ctx.fillRect(247, y + 14, 7, 74);
    ctx.fillRect(259, y + 14, 7, 74);
  }

  // Slight oil/patch realism
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = 'rgba(18,20,22,0.22)';
    ctx.fillRect(60 + Math.random() * 340, Math.random() * 940, 40 + Math.random() * 55, 18 + Math.random() * 40);
  }

  const map = finalizeTexture(c, { repeatX: 1, repeatY: 1, srgb: true, anisotropy: 8 });

  // Matching roughness texture (slightly rougher shoulders, smoother tire tracks)
  const rc = makeCanvas(256, 256);
  rc.ctx.fillStyle = '#c8c8c8';
  rc.ctx.fillRect(0, 0, 256, 256);
  tracks.forEach((tx) => {
    const x = tx / 2;
    rc.ctx.fillStyle = '#8d8d8d';
    rc.ctx.fillRect(x - 10, 0, 20, 256);
  });
  rc.ctx.fillStyle = '#e8e8e8';
  rc.ctx.fillRect(0, 0, 18, 256);
  rc.ctx.fillRect(238, 0, 18, 256);
  const roughnessMap = finalizeTexture(rc.c, { repeatX: 1, repeatY: 1, srgb: false, anisotropy: 4 });

  return { map, roughnessMap };
}

export function createGrassTexture() {
  const { c, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = '#2c5328';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const g = 70 + Math.floor(Math.random() * 48);
    const r = Math.floor(g * 0.45) + (Math.random() > 0.85 ? 25 : 0);
    const b = Math.floor(g * 0.32);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x, y, 3, 5);
  }
  return finalizeTexture(c, { repeatX: 60, repeatY: 60, srgb: true });
}

export function createBusSideTexture(livery) {
  const { c, ctx } = makeCanvas(1024, 384);

  // Base gradient paint
  const bg = ctx.createLinearGradient(0, 0, 0, 384);
  bg.addColorStop(0, livery.roof);
  bg.addColorStop(0.24, livery.roof);
  bg.addColorStop(0.25, livery.secondary);
  bg.addColorStop(0.75, livery.primary);
  bg.addColorStop(1, '#141418');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 384);

  // Dynamic sweeping Kerala tourist / KSRTC graphics
  if (livery.id === 'ksrtc') {
    // Classic clean KSRTC maroon lower, golden yellow band
    ctx.fillStyle = '#f5b800';
    ctx.fillRect(0, 188, 1024, 34);
    ctx.fillStyle = '#fff5cc';
    ctx.fillRect(0, 182, 1024, 6);
    ctx.fillStyle = '#8b1116';
    ctx.fillRect(0, 222, 1024, 162);
    ctx.fillStyle = '#f5b800';
    ctx.fillRect(0, 326, 1024, 14);
    // Emblem circle
    ctx.beginPath();
    ctx.arc(512, 274, 34, 0, Math.PI * 2);
    ctx.fillStyle = '#f5b800';
    ctx.fill();
    ctx.fillStyle = '#8b1116';
    ctx.font = '900 18px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('KSRTC', 512, 280);
  } else {
    // Bold sweeping angular graphics like Komban / ZedOne private buses
    ctx.fillStyle = livery.accent;
    ctx.beginPath();
    ctx.moveTo(0, 260);
    ctx.lineTo(360, 185);
    ctx.lineTo(680, 245);
    ctx.lineTo(1024, 175);
    ctx.lineTo(1024, 212);
    ctx.lineTo(670, 280);
    ctx.lineTo(350, 222);
    ctx.lineTo(0, 298);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = livery.accent2;
    ctx.beginPath();
    ctx.moveTo(0, 310);
    ctx.lineTo(420, 240);
    ctx.lineTo(740, 292);
    ctx.lineTo(1024, 224);
    ctx.lineTo(1024, 238);
    ctx.lineTo(740, 306);
    ctx.lineTo(420, 255);
    ctx.lineTo(0, 326);
    ctx.closePath();
    ctx.fill();

    // Diagonal racing swoosh on rear
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.moveTo(760, 96);
    ctx.lineTo(1024, 96);
    ctx.lineTo(1024, 384);
    ctx.lineTo(620, 384);
    ctx.closePath();
    ctx.fill();
  }

  // Side tinted window band
  ctx.fillStyle = '#0c1820';
  ctx.fillRect(60, 76, 890, 92);
  ctx.strokeStyle = '#334855';
  ctx.lineWidth = 4;
  for (let x = 60; x <= 950; x += 111) {
    ctx.strokeRect(x, 76, 111, 92);
    // Subtle sky sheen inside glass
    const wg = ctx.createLinearGradient(x, 76, x + 70, 168);
    wg.addColorStop(0, 'rgba(130,210,255,0.20)');
    wg.addColorStop(0.45, 'rgba(20,40,55,0.0)');
    wg.addColorStop(1, 'rgba(255,220,160,0.09)');
    ctx.fillStyle = wg;
    ctx.fillRect(x + 2, 78, 107, 88);
  }

  // Bold Kerala bus side lettering
  ctx.textAlign = 'center';
  ctx.font = '900 46px Impact, Arial Black, sans-serif';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeText(livery.badge, 512, 248);
  ctx.fillStyle = livery.id === 'ksrtc' ? '#fff7d6' : '#ffffff';
  ctx.fillText(livery.badge, 512, 248);

  // Malayalam & English route subtitle
  ctx.font = '700 20px Arial, sans-serif';
  ctx.fillStyle = livery.accent;
  ctx.fillText(`${livery.routeEng}  •  ${livery.routeMal}`, 512, 316);

  // Lower skirt & luggage compartment seams
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(270, 290, 180, 74);
  ctx.strokeRect(462, 290, 180, 74);
  ctx.fillStyle = '#18181c';
  ctx.fillRect(0, 356, 1024, 28);

  // Subtle side marker reflectors
  for (let x = 90; x < 960; x += 170) {
    ctx.fillStyle = '#ffb300';
    ctx.fillRect(x, 342, 16, 7);
  }

  return finalizeTexture(c, { repeatX: 1, repeatY: 1, srgb: true });
}

export function createDestinationBoardTexture(livery) {
  const { c, ctx } = makeCanvas(512, 96);
  ctx.fillStyle = '#090d0b';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = '#ff9800';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 88);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffae1a';
  ctx.font = '900 30px monospace';
  ctx.fillText(livery.routeEng, 256, 44);
  ctx.fillStyle = '#ffdf7e';
  ctx.font = '700 24px Arial, sans-serif';
  ctx.fillText(livery.routeMal, 256, 78);

  return finalizeTexture(c, { srgb: true });
}

export function createPlateTexture(text) {
  const { c, ctx } = makeCanvas(256, 64);
  ctx.fillStyle = '#f8c300'; // Commercial yellow Indian bus plate!
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 5;
  ctx.strokeRect(3, 3, 250, 58);
  ctx.fillStyle = '#0d47a1';
  ctx.fillRect(8, 8, 22, 48);
  ctx.fillStyle = '#fff';
  ctx.font = '700 10px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('IND', 19, 44);
  ctx.fillStyle = '#111';
  ctx.font = '900 27px Arial';
  ctx.fillText(text, 140, 42);
  return finalizeTexture(c, { srgb: true });
}

export function createClayRoofTexture() {
  const { c, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#9a3d24';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 24) {
    for (let x = 0; x < 256; x += 20) {
      const shade = (Math.random() - 0.5) * 26;
      ctx.fillStyle = `rgb(${156 + shade},${62 + shade * 0.5},${34 + shade * 0.4})`;
      ctx.fillRect(x + 1, y + 1, 18, 21);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x, y + 21, 20, 3);
    }
  }
  return finalizeTexture(c, { repeatX: 3, repeatY: 2, srgb: true });
}

export function createLateriteTexture() {
  const { c, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#8b432b';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    const off = (y / 32) % 2 === 0 ? 0 : 32;
    for (let x = -32; x < 256; x += 64) {
      const v = (Math.random() - 0.5) * 22;
      ctx.fillStyle = `rgb(${140 + v},${68 + v * 0.6},${42 + v * 0.4})`;
      ctx.fillRect(x + off + 2, y + 2, 60, 28);
    }
  }
  return finalizeTexture(c, { repeatX: 2, repeatY: 1, srgb: true });
}

export function createSignTexture(title, subtitle, bg = '#0f5c3e', fg = '#ffffff', border = '#f6c844') {
  const { c, ctx } = makeCanvas(512, 192);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 176);
  ctx.textAlign = 'center';
  ctx.fillStyle = fg;
  ctx.font = '900 44px Arial, sans-serif';
  ctx.fillText(title, 256, 88);
  ctx.fillStyle = border;
  ctx.font = '700 28px Arial, sans-serif';
  ctx.fillText(subtitle, 256, 142);
  return finalizeTexture(c, { srgb: true });
}

export function createSpeedBreakerTexture() {
  const { c, ctx } = makeCanvas(256, 64);
  for (let x = 0; x < 256; x += 32) {
    ctx.fillStyle = (x / 32) % 2 === 0 ? '#f4c120' : '#18181b';
    ctx.fillRect(x, 0, 32, 64);
  }
  return finalizeTexture(c, { repeatX: 1, repeatY: 1, srgb: true });
}
