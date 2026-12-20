import * as THREE from 'three';

function roundedRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.closePath();
}

export function createKageWordmark({ width = 1024, height = 320, includeShadow = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, width, height);
  context.save();
  context.translate(width * 0.05, 0);
  context.transform(1, 0, -0.16, 1, 0, 0);
  context.font = `italic 900 ${Math.floor(height * 0.68)}px Arial, Helvetica, sans-serif`;
  context.textBaseline = 'middle';
  context.textAlign = 'left';
  context.lineJoin = 'round';
  if (includeShadow) {
    context.shadowColor = 'rgba(0, 65, 255, 0.95)';
    context.shadowBlur = height * 0.16;
    context.lineWidth = height * 0.065;
    context.strokeStyle = '#1e68ff';
    context.strokeText('KAGE', 12, height * 0.52);
  }
  const lettering = context.createLinearGradient(0, height * 0.1, width * 0.72, height * 0.86);
  lettering.addColorStop(0, '#f8fbff');
  lettering.addColorStop(0.35, '#c7d5fb');
  lettering.addColorStop(0.62, '#7798ee');
  lettering.addColorStop(1, '#edf4ff');
  context.fillStyle = lettering;
  context.shadowBlur = 0;
  context.fillText('KAGE', 12, height * 0.52);
  context.restore();

  context.save();
  context.translate(width * 0.02, height * 0.04);
  context.strokeStyle = 'rgba(30, 111, 255, 0.92)';
  context.lineWidth = Math.max(3, height * 0.025);
  context.beginPath();
  context.moveTo(width * 0.01, height * 0.72);
  context.lineTo(width * 0.22, height * 0.13);
  context.lineTo(width * 0.17, height * 0.48);
  context.lineTo(width * 0.39, height * 0.05);
  context.stroke();
  context.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export function createKageIdentityTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 320;
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = 'rgba(5, 9, 24, 0.82)';
  roundedRect(context, 6, 12, 1008, 296, 34);
  context.fill();
  context.shadowColor = 'rgba(34, 97, 255, 0.86)';
  context.shadowBlur = 22;
  context.fillStyle = '#f1f5ff';
  context.font = 'italic 900 202px Arial, Helvetica, sans-serif';
  context.textBaseline = 'middle';
  context.fillText('KAGE', 34, 166);
  context.shadowBlur = 24;
  context.fillStyle = '#e8edff';
  context.font = '900 190px sans-serif';
  context.fillText('影', 710, 172);
  context.shadowBlur = 0;
  context.strokeStyle = 'rgba(56, 111, 255, 0.9)';
  context.lineWidth = 9;
  context.beginPath();
  context.moveTo(18, 270);
  context.lineTo(382, 270);
  context.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function createClusterTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 256;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const context = canvas.getContext('2d');
  const state = { canvas, context, texture };
  drawCluster(state, { speedKmh: 0, rpm: 650, gear: 'N', engineOn: false, load: 0 });
  return state;
}

export function drawCluster(screen, data) {
  const { canvas, context, texture } = screen;
  context.clearRect(0, 0, canvas.width, canvas.height);
  const gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, '#08121e');
  gradient.addColorStop(1, '#03060d');
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = 'rgba(56, 117, 255, 0.78)';
  context.lineWidth = 5;
  context.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

  const glow = data.engineOn ? '#b8efff' : '#71839b';
  context.fillStyle = glow;
  context.font = '800 96px Arial, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(String(Math.round(data.speedKmh)).padStart(2, '0'), 210, 128);
  context.fillStyle = '#70a8ff';
  context.font = '700 26px Arial, sans-serif';
  context.fillText('KM/H', 210, 202);
  context.fillStyle = data.engineOn ? '#eef4ff' : '#73809a';
  context.font = '900 84px Arial, sans-serif';
  context.fillText(data.gear || 'N', 514, 112);
  context.fillStyle = '#9bb4da';
  context.font = '600 22px Arial, sans-serif';
  context.fillText(`${Math.round(data.rpm || 0)} RPM`, 514, 174);
  context.fillStyle = 'rgba(44, 91, 164, 0.48)';
  context.fillRect(48, 226, 544, 8);
  context.fillStyle = data.engineOn ? '#4ba5ff' : '#38495d';
  context.fillRect(48, 226, 544 * Math.max(0, Math.min(1, (data.rpm || 0) / 2200)), 8);
  context.textAlign = 'left';
  context.fillStyle = '#7392ba';
  context.font = '600 18px Arial, sans-serif';
  context.fillText(data.engineOn ? (data.load > 0.2 ? 'ENGINE LOAD' : 'POWERTRAIN READY') : 'ENGINE OFF', 28, 36);
  texture.needsUpdate = true;
}

export function createNavigationTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const context = canvas.getContext('2d');
  context.fillStyle = '#061323';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = 'rgba(78, 111, 146, 0.22)';
  context.lineWidth = 1;
  for (let x = 20; x < canvas.width; x += 38) {
    context.beginPath(); context.moveTo(x, 0); context.lineTo(x, canvas.height); context.stroke();
  }
  for (let y = 18; y < canvas.height; y += 38) {
    context.beginPath(); context.moveTo(0, y); context.lineTo(canvas.width, y); context.stroke();
  }
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.strokeStyle = '#4f9fff';
  context.lineWidth = 13;
  context.beginPath();
  context.moveTo(56, 256); context.lineTo(158, 256); context.lineTo(226, 192);
  context.lineTo(282, 192); context.lineTo(354, 106); context.lineTo(462, 106);
  context.stroke();
  context.strokeStyle = 'rgba(159, 200, 255, 0.55)';
  context.lineWidth = 2;
  context.stroke();
  context.fillStyle = '#e9f5ff';
  context.beginPath(); context.arc(226, 192, 11, 0, Math.PI * 2); context.fill();
  context.fillStyle = '#72b7ff';
  context.beginPath(); context.moveTo(226, 168); context.lineTo(212, 197); context.lineTo(240, 197); context.closePath(); context.fill();
  context.fillStyle = '#9fb9d9';
  context.font = '700 22px Arial, sans-serif';
  context.fillText('KAGE TEST ROUTE', 20, 35);
  context.font = '600 16px Arial, sans-serif';
  context.fillText('NORTH SERVICE ROAD', 20, 60);
  context.fillStyle = 'rgba(72, 157, 255, 0.18)';
  context.beginPath(); context.arc(226, 192, 28, 0, Math.PI * 2); context.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
