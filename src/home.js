// Home-page-only bundle: carries three.js and the 3D welding cell, so other pages stay light.
// main.js (app.js) picks this up from window when the page has a #hero-canvas.
import { createRobotScene } from './robot.js';

window.VentekRobot = createRobotScene;
