// Brings the painting to life. The graphics chip draws the picture about 60 times a second,
// and for every pixel the program below asks: which spot of the painting belongs here?
// Moving the answer a little bends the picture, so a man can nod without being cut out of
// the wood. If the device can't do this, stage.js moves a still picture instead.

const ASPECT = 3800 / 2374; // the painting is wider than tall, so turning has to allow for it
const TAU = Math.PI * 2;

// What moves. All places are fractions of the painting: 0,0 is the top left corner.
//   at: the middle of it   size: how far the movement reaches   foot: the point that stays put
//   turn: how far it sways (in radians)   every: seconds for one full movement
//   start: so they don't all move together
export const FIGURES = [
  // the people in the office
  { who: "waiting man", at: [0.062, 0.345], size: [0.05, 0.09], foot: [0.062, 0.42], turn: 0.05, every: 5.2, start: 0 },
  { who: "his hat", at: [0.082, 0.45], size: [0.036, 0.07], foot: [0.08, 0.52], turn: 0.04, every: 5.2, start: 0.1 },
  { who: "man behind the door", at: [0.119, 0.27], size: [0.026, 0.08], foot: [0.112, 0.34], turn: 0.06, every: 4.4, start: 0.5 },
  { who: "young writer", at: [0.252, 0.315], size: [0.04, 0.07], foot: [0.256, 0.385], turn: 0.05, every: 4.6, start: 0.2 },
  { who: "his writing hand", at: [0.232, 0.365], size: [0.017, 0.034], foot: [0.224, 0.395], turn: 0.09, every: 0.9, start: 0 },
  { who: "man in green", at: [0.439, 0.375], size: [0.034, 0.068], foot: [0.434, 0.45], turn: 0.06, every: 3.9, start: 0.6 },
  { who: "thin man", at: [0.486, 0.358], size: [0.034, 0.068], foot: [0.485, 0.44], turn: 0.05, every: 4.7, start: 0.15 },
  { who: "white-haired man", at: [0.576, 0.4], size: [0.043, 0.078], foot: [0.568, 0.48], turn: 0.055, every: 3.6, start: 0.35 },
  { who: "woman bending down", at: [0.345, 0.59], size: [0.045, 0.07], foot: [0.318, 0.615], turn: 0.06, every: 3.2, start: 0.7 },
  { who: "man pointing", at: [0.724, 0.235], size: [0.04, 0.08], foot: [0.708, 0.31], turn: 0.045, every: 3.3, start: 0.45 },
  { who: "the letter", at: [0.757, 0.365], size: [0.032, 0.045], foot: [0.785, 0.385], turn: 0.06, every: 2.7, start: 0.1 },
  { who: "man in the square cap", at: [0.792, 0.275], size: [0.042, 0.085], foot: [0.8, 0.36], turn: 0.04, every: 5.6, start: 0.8 },
  { who: "man by the cupboard", at: [0.937, 0.3], size: [0.045, 0.08], foot: [0.945, 0.385], turn: 0.045, every: 4.9, start: 0.25 },
  // things that hang, swinging from their strings
  { who: "the bird", at: [0.577, 0.665], size: [0.034, 0.12], foot: [0.575, 0.55], turn: 0.045, every: 3.1, start: 0 },
  { who: "the hat held out", at: [0.645, 0.715], size: [0.04, 0.07], foot: [0.641, 0.64], turn: 0.06, every: 2.9, start: 0.55 },
  { who: "the grapes", at: [0.673, 0.625], size: [0.028, 0.06], foot: [0.668, 0.55], turn: 0.05, every: 3.4, start: 0.3 },
  { who: "bag on the beam", at: [0.392, 0.055], size: [0.034, 0.065], foot: [0.395, -0.01], turn: 0.045, every: 4.2, start: 0 },
  { who: "bag beside it", at: [0.46, 0.07], size: [0.036, 0.07], foot: [0.46, 0], turn: 0.045, every: 4.5, start: 0.4 },
  { who: "dark bag", at: [0.456, 0.21], size: [0.027, 0.07], foot: [0.456, 0.14], turn: 0.05, every: 3.8, start: 0.7 },
  { who: "bag on the pegs", at: [0.383, 0.2], size: [0.024, 0.055], foot: [0.382, 0.15], turn: 0.06, every: 3.5, start: 0.2 },
  { who: "small bag", at: [0.412, 0.165], size: [0.016, 0.045], foot: [0.412, 0.12], turn: 0.06, every: 3.2, start: 0.9 },
  { who: "paper on the pegs", at: [0.352, 0.18], size: [0.02, 0.05], foot: [0.352, 0.135], turn: 0.07, every: 2.9, start: 0.5 },
  { who: "bags by the entrance", at: [0.045, 0.165], size: [0.04, 0.11], foot: [0.06, 0.07], turn: 0.025, every: 5.0, start: 0.6 },
  { who: "bag by the window", at: [0.285, 0.245], size: [0.02, 0.05], foot: [0.28, 0.2], turn: 0.06, every: 3.6, start: 0.1 },
  { who: "bag under the shelf", at: [0.773, 0.165], size: [0.022, 0.05], foot: [0.77, 0.115], turn: 0.05, every: 3.9, start: 0.35 },
  { who: "bag on the cupboard", at: [0.921, 0.125], size: [0.016, 0.04], foot: [0.92, 0.085], turn: 0.06, every: 3.3, start: 0.75 },
];

// The egg that leaves: where it lies in the basket, and where it ends up.
export const EGG = { basket: [0.4195, 0.6764], bowl: [0.794, 0.594], size: [0.0076, 0.0088] };

const SCRAPS = 16; // torn bits of paper, floating down
const DUST = 70; // specks in the light from the window

const PICTURE_CORNERS = `
attribute vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }`;

const two = ([x, y]) => `vec2(${x.toFixed(4)}, ${y.toFixed(4)})`;

const PICTURE = `
precision highp float;
#define FIGURES ${FIGURES.length}
uniform sampler2D painting;
uniform vec2 view;            // the screen, in real pixels
uniform vec4 place;           // where the painting is: left, top, width, height
uniform float time;
uniform vec4 spot[FIGURES];   // middle and reach of each figure
uniform vec3 move[FIGURES];   // foot, and how far it is turned now
uniform vec4 shade;           // how dark to make each side for the words: left, right, top, bottom
uniform vec4 egg;             // where it is, how far it has turned, how big it is
uniform vec4 around;          // at the end: where the painting that holds the small framed one is
uniform float rim;            // how wide the gold frame is, or 0 when there is no frame
uniform float night;          // how dark the painting around the frame is

const float ASPECT = ${ASPECT.toFixed(5)};
const vec2 BASKET = ${two(EGG.basket)};
const vec2 EGG = ${two(EGG.size)};

// 1 in the middle of an oval, fading to 0 at its edge
float oval(vec2 q, vec2 middle, vec2 reach) {
  vec2 d = (q - middle) / reach;
  float k = max(0.0, 1.0 - dot(d, d));
  return k * k * (3.0 - 2.0 * k);
}

vec2 turned(vec2 v, float a) {
  v.x *= ASPECT;
  v = vec2(v.x * cos(a) - v.y * sin(a), v.x * sin(a) + v.y * cos(a));
  v.x /= ASPECT;
  return v;
}

// The color of one spot of the living painting
vec3 alive(vec2 q) {
  vec2 s = q;

  // Heads nod from the neck, and bags and birds swing from their strings.
  for (int i = 0; i < FIGURES; i++) {
    float k = oval(q, spot[i].xy, spot[i].zw);
    if (k > 0.0) s = move[i].xy + turned(s - move[i].xy, -move[i].z * k);
  }

  // A draft from the door lifts the edges of the papers on the shelves and the desk.
  float papers = max(max(oval(q, vec2(0.30, 0.045), vec2(0.075, 0.05)), oval(q, vec2(0.90, 0.045), vec2(0.15, 0.06))),
                     max(oval(q, vec2(0.385, 0.30), vec2(0.11, 0.035)), oval(q, vec2(0.71, 0.50), vec2(0.06, 0.12))));
  s += papers * vec2(sin(q.y * 170.0 + time * 1.7), sin(q.x * 120.0 - time * 2.1)) * vec2(0.0004, 0.0009);

  vec3 c = texture2D(painting, s).rgb;

  // The man behind the door blinks: for a moment, the skin below his eye covers it.
  float wink = smoothstep(0.965, 0.985, sin(time * 1.35)) + smoothstep(0.97, 0.985, sin(time * 0.83 + 2.0));
  float lid = min(1.0, wink) * smoothstep(0.0, 0.35, oval(s, vec2(0.1349, 0.2662), vec2(0.0052, 0.0082)));
  c = mix(c, texture2D(painting, vec2(s.x, 0.2795 + (s.y - 0.2662) * 0.35)).rgb * 0.92, lid);

  // Once the egg has gone, its place shows the egg behind it, in shadow.
  float gone = smoothstep(0.0, 0.004, distance(egg.xy, BASKET));
  vec2 hole = (q - BASKET) / EGG;
  float empty = gone * (1.0 - smoothstep(0.80, 1.0, dot(hole, hole)));
  c = mix(c, texture2D(painting, s + vec2(0.0020, -0.0125)).rgb * mix(0.42, 0.75, smoothstep(0.9, -0.9, hole.y)), empty);

  // Sand runs through the hourglass: a thin thread, and grains jumping where it lands.
  float fall = smoothstep(0.4035, 0.4045, q.y) * smoothstep(0.4145, 0.4135, q.y);
  float thread = smoothstep(0.00042, 0.00010, abs(q.x - 0.6901)) * fall;
  c = mix(c, vec3(0.98, 0.84, 0.50), thread * (0.70 + 0.30 * sin(q.y * 5200.0 - time * 42.0)));

  // Day comes and goes in the window, and a beam of it falls across the room.
  float day = 0.5 + 0.28 * sin(time * 0.23) + 0.22 * sin(time * 0.57 + 1.0);
  float panes = oval(q, vec2(0.636, 0.165), vec2(0.105, 0.15)) * smoothstep(0.42, 0.75, c.r);
  c += panes * day * vec3(0.16, 0.13, 0.07);
  float down = (q.y - 0.10) / 0.82;
  float middle = 0.632 - 0.20 * down;
  float beam = smoothstep(0.085 + 0.05 * down, 0.0, abs(q.x - middle)) * smoothstep(0.0, 0.2, down) * smoothstep(1.05, 0.35, down);
  c += beam * (0.35 + 0.65 * day) * vec3(0.115, 0.092, 0.052);

  // The egg on its way, with a soft shadow under it once it lies in the bowl
  if (gone > 0.0) {
    vec2 under = (q - egg.xy - vec2(0.0, 0.0075 * egg.w)) / (EGG * egg.w * vec2(1.15, 0.55));
    c *= 1.0 - 0.45 * smoothstep(1.0, 0.0, dot(under, under)) * smoothstep(0.10, 0.0, distance(egg.xy, ${two(EGG.bowl)}));
    vec2 d = turned(q - egg.xy, -egg.z) / egg.w;
    vec2 e = d / EGG;
    float shell = 1.0 - smoothstep(0.64, 0.80, dot(e, e)); // a little inside its edge, so nothing of the basket comes along
    c = mix(c, texture2D(painting, BASKET + d).rgb * vec3(1.06, 1.04, 1.0), shell);
  }
  return c;
}

// A carved gold frame. d: how far out from the picture, 0 to 1. side: which of the four pieces.
vec3 gold(float d, vec2 side, vec2 screen) {
  float carve = 0.55 + 0.45 * sin(d * 9.5 + 0.6) * (1.0 - 0.4 * d);
  float lit = 0.78 + 0.30 * dot(side, vec2(-0.35, -0.94));
  float wear = 0.94 + 0.06 * sin(screen.x * 0.31) * sin(screen.y * 0.27) + 0.04 * sin(screen.x * 0.05 + screen.y * 0.07);
  vec3 c = mix(vec3(0.27, 0.17, 0.06), vec3(0.93, 0.74, 0.40), carve * lit * wear);
  c *= smoothstep(0.0, 0.07, d) * (1.0 - 0.45 * smoothstep(0.90, 1.0, d));
  return c;
}

void main() {
  vec2 screen = vec2(gl_FragCoord.x, view.y - gl_FragCoord.y);
  vec3 c;
  // The scan has a thin pale border, so the framed picture starts a little inside it.
  vec2 corner = place.xy + place.zw * 0.014;
  vec2 size = place.zw * 0.972;
  vec2 past = max(corner - screen, screen - corner - size);
  float out_ = max(past.x, past.y);
  if (rim <= 0.0 || out_ <= 0.0) {
    c = alive((screen - place.xy) / place.zw);
  } else if (out_ < rim) {
    vec2 side = past.x > past.y ? vec2(sign(screen.x - corner.x - size.x * 0.5), 0.0) : vec2(0.0, sign(screen.y - corner.y - size.y * 0.5));
    c = gold(out_ / rim, side, screen);
  } else {
    c = alive((screen - around.xy) / around.zw);
    c = mix(c, c * vec3(0.27, 0.25, 0.25), night);
    // the frame's soft shadow, falling a little downward
    vec2 low = screen - vec2(0.0, rim * 0.5);
    vec2 p2 = max(corner - low, low - corner - size);
    c *= 1.0 - 0.6 * night * exp(-max(0.0, length(max(p2, 0.0)) - rim) / (rim * 1.6));
  }

  // Darken the side the words are on, so pale words can be read anywhere.
  vec2 at = screen / view;
  float dark = max(max(shade.x * smoothstep(0.62, 0.30, at.x), shade.y * smoothstep(0.38, 0.68, at.x)),
                   max(shade.z * smoothstep(0.62, 0.36, at.y), shade.w * smoothstep(0.40, 0.60, at.y)));
  c = mix(c, c * vec3(0.19, 0.175, 0.17), dark);
  gl_FragColor = vec4(c, 1.0);
}`;

// Torn paper that tumbles down and dust in the light. Each bit works out its own path from
// four random numbers and the time, so nothing has to be stored.
const BITS_PLACES = `
attribute vec4 chance;
attribute float isScrap;
uniform vec2 view;
uniform vec4 place;
uniform vec4 shade;
uniform float time;
varying vec4 tint;
varying float angle;
varying float flip;
varying float scrap;
void main() {
  scrap = isScrap;
  vec2 q;
  float size;
  if (isScrap > 0.5) {
    float life = fract(time / (13.0 + 10.0 * chance.x) + chance.y);
    q = vec2(0.24 + 0.68 * chance.z + 0.024 * sin(life * 15.0 + chance.w * 6.3) - 0.04 * life, mix(0.05 + 0.1 * chance.w, 0.93, life));
    size = 0.0075 + 0.0055 * chance.x;
    angle = 0.7 * sin(life * 15.0 + chance.w * 6.3) + chance.y * 6.3;
    flip = cos(life * 26.0 + chance.z * 6.3);
    tint = vec4(mix(vec3(0.80, 0.74, 0.62), vec3(0.97, 0.94, 0.86), abs(flip)), smoothstep(0.0, 0.06, life) * smoothstep(1.0, 0.92, life));
  } else {
    float life = fract(time / (9.0 + 9.0 * chance.x) + chance.y);
    float down = fract(chance.w + 0.16 * life);
    q = vec2(0.632 - 0.20 * down + 0.15 * (chance.z - 0.5) + 0.012 * sin(life * 9.0 + chance.x * 6.3), 0.12 + 0.74 * down);
    size = 0.0009 + 0.0012 * chance.x;
    angle = 0.0;
    flip = 1.0;
    tint = vec4(1.0, 0.91, 0.70, 0.6 * smoothstep(0.0, 0.25, life) * smoothstep(1.0, 0.7, life) * (1.0 - 0.6 * down));
  }
  vec2 screen = (place.xy + q * place.zw) / view;
  // Behind the words it's dark, so the bits go dark there too and never cross a letter brightly.
  float dark = max(max(shade.x * smoothstep(0.62, 0.40, screen.x), shade.y * smoothstep(0.38, 0.60, screen.x)),
                   max(shade.z * smoothstep(0.62, 0.45, screen.y), shade.w * smoothstep(0.40, 0.55, screen.y)));
  tint *= vec4(vec3(1.0 - 0.6 * dark), 1.0 - 0.8 * dark);
  gl_Position = vec4(screen.x * 2.0 - 1.0, 1.0 - screen.y * 2.0, 0.0, 1.0);
  gl_PointSize = max(2.0, size * place.z);
}`;

const BITS = `
precision mediump float;
varying vec4 tint;
varying float angle;
varying float flip;
varying float scrap;
uniform float fade;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  d = vec2(d.x * cos(angle) - d.y * sin(angle), d.x * sin(angle) + d.y * cos(angle));
  float shape;
  vec3 color = tint.rgb;
  if (scrap > 0.5) {
    d.y /= max(0.12, abs(flip)); // it turns over as it falls
    float torn = 0.050 * sin(d.x * 11.0 + 0.6) + 0.016 * sin(d.x * 27.0);
    float ragged = 0.045 * sin(d.y * 13.0 + 2.0);
    shape = smoothstep(0.035, -0.035, abs(d.x + ragged) - 0.32) * smoothstep(0.035, -0.035, abs(d.y + torn) - 0.22);
    float line = smoothstep(0.2, 0.9, sin(d.y * 50.0)) * smoothstep(0.26, 0.22, abs(d.x)) * smoothstep(0.18, 0.15, abs(d.y));
    color *= 1.0 - 0.32 * line * step(0.0, flip); // lines of writing, on one side only
    color *= 0.86 + 0.24 * smoothstep(-0.3, 0.3, d.x + d.y); // a fold of light across it
  } else {
    shape = 1.0 - smoothstep(0.15, 0.5, length(d));
  }
  gl_FragColor = vec4(color, tint.a * shape * fade);
}`;

function program(gl, vertex, fragment) {
  const made = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(made, shader);
  }
  gl.linkProgram(made);
  if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made));
  return { made, uniform: (name) => gl.getUniformLocation(made, name), attribute: (name) => gl.getAttribLocation(made, name) };
}

// Returns a function that draws one frame, or throws if this device can't.
export function wakePainting(canvas, image) {
  const look = { alpha: false, antialias: false, powerPreference: "high-performance" };
  const gl2 = canvas.getContext("webgl2", look);
  const gl = gl2 ?? canvas.getContext("webgl", look);
  if (!gl) throw new Error("No WebGL here.");
  if (gl.getParameter(gl.MAX_TEXTURE_SIZE) < image.naturalWidth) throw new Error("The painting is too big for this device.");

  const picture = program(gl, PICTURE_CORNERS, PICTURE);
  const bits = program(gl, BITS_PLACES, BITS);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl2 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  if (gl2) gl.generateMipmap(gl.TEXTURE_2D); // smaller copies, so the far view doesn't sparkle

  const corners = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const dots = gl.createBuffer();
  const count = SCRAPS + DUST;
  const numbers = new Float32Array(count * 5);
  for (let i = 0; i < count; i++) {
    for (let n = 0; n < 4; n++) numbers[i * 5 + n] = Math.random();
    numbers[i * 5 + 4] = i < SCRAPS ? 1 : 0;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, dots);
  gl.bufferData(gl.ARRAY_BUFFER, numbers, gl.STATIC_DRAW);

  gl.useProgram(picture.made);
  gl.uniform4fv(picture.uniform("spot"), FIGURES.flatMap(({ at, size }) => [...at, ...size]));
  const at = Object.fromEntries(["view", "place", "time", "move", "shade", "egg", "around", "rim", "night"].map((name) => [name, picture.uniform(name)]));
  const bitsAt = Object.fromEntries(["view", "place", "time", "fade", "shade"].map((name) => [name, bits.uniform(name)]));
  const corner = picture.attribute("corner");
  const chance = bits.attribute("chance");
  const isScrap = bits.attribute("isScrap");
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  // place, width and height are in page pixels; sharpness is how many real pixels each one gets.
  // ending: null, or { around, rim, night } while the painting shrinks into its frame.
  return function draw({ time, place, width, height, sharpness, shade, egg, ending }) {
    const [w, h] = [Math.round(width * sharpness), Math.round(height * sharpness)];
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    gl.viewport(0, 0, w, h);
    const real = (p) => [p.left, p.top, p.width, p.height].map((n) => n * sharpness);
    const box = real(place);

    gl.useProgram(picture.made);
    gl.disable(gl.BLEND);
    gl.uniform2f(at.view, w, h);
    gl.uniform4fv(at.place, box);
    gl.uniform1f(at.time, time);
    gl.uniform4fv(at.shade, shade);
    gl.uniform4fv(at.egg, [egg.x, egg.y, egg.turn, egg.size]);
    gl.uniform4fv(at.around, ending ? real(ending.around) : box);
    gl.uniform1f(at.rim, ending ? ending.rim * sharpness : 0);
    gl.uniform1f(at.night, ending ? ending.night : 0);
    gl.uniform3fv(at.move, FIGURES.flatMap(({ foot, turn, every, start }) => [...foot, turn * Math.sin((time / every + start) * TAU)]));
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.useProgram(bits.made);
    gl.enable(gl.BLEND);
    gl.uniform2f(bitsAt.view, w, h);
    // At the end the scraps stop falling in the small painting and start in the big one.
    const night = ending ? ending.night : 0;
    gl.uniform4fv(bitsAt.place, night > 0.5 ? real(ending.around) : box);
    gl.uniform1f(bitsAt.fade, Math.abs(1 - 2 * night));
    gl.uniform1f(bitsAt.time, time);
    gl.uniform4fv(bitsAt.shade, shade);
    gl.bindBuffer(gl.ARRAY_BUFFER, dots);
    gl.enableVertexAttribArray(chance);
    gl.vertexAttribPointer(chance, 4, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(isScrap);
    gl.vertexAttribPointer(isScrap, 1, gl.FLOAT, false, 20, 16);
    gl.drawArrays(gl.POINTS, 0, count);
    if (isScrap !== corner && isScrap !== 0) gl.disableVertexAttribArray(isScrap);
  };
}
