// Starts the parts that move: the painting, the words under the mouse, and the glass sliders.
// The calculator itself is app.js, and it works without any of this.

import { startHover } from "./hover.js";
import { startSliders } from "./slider.js";
import { stage, startStage } from "./stage.js";

startStage({ document, window });
startHover({ document, window });
startSliders({ document, window });
window.stage = stage; // so the painting can be checked from the browser's console
