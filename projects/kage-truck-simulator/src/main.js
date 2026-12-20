import './styles.css';
import { Game } from './game/Game.js';

const canvas = document.querySelector('#game-canvas');
const hudRoot = document.querySelector('#hud');
const loadingScreen = document.querySelector('#loading-screen');
const loadingStatus = document.querySelector('#loading-status');

const game = new Game({ canvas, hudRoot, loadingStatus });
window.__KAGE_TRUCK_SIM__ = game;

game.start().then(() => {
  loadingScreen.classList.add('is-ready');
}).catch((error) => {
  console.error('KAGE Truck Simulator failed to initialize:', error);
  loadingStatus.textContent = `Initialization failed: ${error.message}`;
  loadingScreen.classList.remove('is-ready');
  loadingScreen.classList.add('has-error');
});

window.addEventListener('beforeunload', () => game.dispose(), { once: true });
