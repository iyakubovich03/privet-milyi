// The camera picture → the look, on the GPU: fitted to the frame (zoomed out) and mirrored like a selfie.
// Colour grade for the whole frame; skin smoothing and blush inside the face masks; a soft glow. (Lips: off.)
// Where the frame reaches past the camera picture, the band shows its edge mirrored, blurred and dimmed, fading in
// over the first 5% so there is no line where the picture ends.
import { W, H } from "./frame.js";

const VS = `attribute vec2 p; varying vec2 uv;
void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

const FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 uv;
uniform sampler2D cam, masks;
uniform vec4 crop;                 // x, y, w, h as fractions of the video
uniform vec2 px;                   // one #out pixel, in video texture coordinates
uniform float maskOn;              // 0..1: fades the face effects in and out
uniform float gray, bright, contrast, sat, hue;
uniform vec4 tint;                 // rgb 0..1, a = strength (soft light)
uniform float smooth, lip, gloss, blush, glow;
uniform vec3 lipColor, blushColor;
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

vec3 hueRotate(vec3 c, float a) {  // the CSS hue-rotate() matrix
  float co = cos(a), si = sin(a);
  return vec3(
    dot(c, vec3(0.213 + co * 0.787 - si * 0.213, 0.715 - co * 0.715 - si * 0.715, 0.072 - co * 0.072 + si * 0.928)),
    dot(c, vec3(0.213 - co * 0.213 + si * 0.143, 0.715 + co * 0.285 + si * 0.140, 0.072 - co * 0.072 - si * 0.283)),
    dot(c, vec3(0.213 - co * 0.213 - si * 0.787, 0.715 - co * 0.715 + si * 0.715, 0.072 + co * 0.928 + si * 0.072)));
}
// The "color" blend mode's SetLum: this hue, that brightness, clipped without shifting the hue.
vec3 setLum(vec3 c, float l) {
  c += l - dot(c, LUMA);
  float L = dot(c, LUMA), n = min(min(c.r, c.g), c.b), x = max(max(c.r, c.g), c.b);
  if (n < 0.0) c = L + (c - L) * L / (L - n);
  if (x > 1.0) c = L + (c - L) * (1.0 - L) / (x - L);
  return c;
}
vec3 softLight(vec3 b, vec3 s) {
  return mix(b - (1.0 - 2.0 * s) * b * (1.0 - b), b + (2.0 * s - 1.0) * (sqrt(b) - b), step(0.5, s));
}

// Edge-preserving smoothing: neighbours count only as much as they look like the centre pixel,
// so pores and blemishes soften while eyes, lips and the jaw line stay sharp.
vec3 bilateral(vec2 tc, vec3 c0) {
  vec3 sum = c0; float wsum = 1.0;
  for (int r = 1; r <= 3; r++) {
    for (int a = 0; a < 8; a++) {
      float ang = float(a) * 0.785398 + float(r) * 0.39;
      vec2 o = vec2(cos(ang), sin(ang)) * float(r) * 2.6 * px;
      vec3 ci = texture2D(cam, tc + o).rgb;
      vec3 d = ci - c0;
      float w = exp(-dot(d, d) * 90.0);
      sum += ci * w; wsum += w;
    }
  }
  return sum / wsum;
}

vec3 haze(vec2 tc) { // a wide, cheap blur for the glow
  vec3 s = vec3(0.0);
  for (int a = 0; a < 8; a++) {
    float ang = float(a) * 0.785398;
    s += texture2D(cam, tc + vec2(cos(ang), sin(ang)) * 22.0 * px).rgb;
  }
  return s / 8.0;
}

void main() {
  vec2 tc = vec2(crop.x + (1.0 - uv.x) * crop.z, crop.y + (1.0 - uv.y) * crop.w);
  vec2 out2 = max(-tc, tc - 1.0); float past = max(out2.x, out2.y); // how far past the camera picture (≤ 0: inside it)
  bool band = past > 0.0;
  if (band) tc = 1.0 - abs(1.0 - abs(tc));              // past the camera picture: its edge, mirrored…
  vec3 c = texture2D(cam, tc).rgb;
  if (band) c = mix(c, mix(c, haze(tc), 0.85) * 0.55, smoothstep(0.0, 0.05, past)); // …blurred and dimmed, fading in: no line
  vec3 m = texture2D(masks, vec2(uv.x, 1.0 - uv.y)).rgb * maskOn;  // r skin, g lips, b blush

  if (m.r * smooth > 0.001) c = mix(c, bilateral(tc, c), clamp(m.r * smooth * 1.15, 0.0, 1.0));
  if (m.g * lip > 0.001) {
    float l = dot(c, LUMA);
    vec3 tinted = setLum(lipColor, l * 0.9);                                                 // keeps the lip texture
    c = mix(c, tinted, m.g * lip * 0.8);
    c += smoothstep(0.45, 0.8, l) * m.g * gloss * 0.32;                                      // gloss on the brightest bits
  }
  c = mix(c, softLight(c, blushColor), m.b * blush * 0.55);

  c = mix(c, vec3(dot(c, LUMA)), gray);
  c *= bright;
  c = (c - 0.5) * contrast + 0.5;
  c = mix(vec3(dot(c, LUMA)), c, sat);
  c = hueRotate(c, hue);
  c = clamp(c, 0.0, 1.0);
  c = mix(c, softLight(c, tint.rgb), tint.a);
  if (glow > 0.001) { vec3 h = haze(tc) * bright; c = 1.0 - (1.0 - c) * (1.0 - h * glow * 0.38); }
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}

export function createBeauty(canvas) {
  canvas.width = W; canvas.height = H;
  // The buffer is not kept between frames: kept, Safari copies the picture so slowly that the booth drops from 60 to
  // 24 frames a second (speed check, 2026-12-24). So read the picture only in the frame it is drawn (the booth copies
  // it to the screen and the video right after render(), and grab() is called there too).
  const gl = canvas.getContext("webgl", { preserveDrawingBuffer: false, premultipliedAlpha: false, antialias: false });
  if (!gl) throw Object.assign(new Error("WebGL is off in this browser"), { kind: "webgl" });
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS)); gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const texture = () => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const tex = texture(), maskTex = texture();
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3)); // no face yet
  const u = (n) => gl.getUniformLocation(prog, n);
  const U = {};
  for (const n of ["cam", "masks", "crop", "px", "maskOn", "gray", "bright", "contrast", "sat", "hue", "tint", "smooth", "lip", "gloss", "blush", "glow", "lipColor", "blushColor"]) U[n] = u(n);
  gl.uniform1i(U.cam, 0); gl.uniform1i(U.masks, 1);
  gl.viewport(0, 0, W, H);

  return {
    gl,
    // masks: { canvas, on } from masks.js, or null (no face: colour only)
    render(video, crop, look, masks = null) {
      const vw = video.videoWidth, vh = video.videoHeight;
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } // the frame is set at Start
      gl.viewport(0, 0, W, H);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, maskTex);
      if (masks?.canvas && masks.fresh) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, masks.canvas);
      gl.uniform1f(U.maskOn, masks ? masks.on : 0);
      gl.uniform4f(U.crop, crop.x / vw, crop.y / vh, crop.w / vw, crop.h / vh);
      gl.uniform2f(U.px, crop.w / vw / W, crop.h / vh / H);
      gl.uniform1f(U.smooth, look.smooth); gl.uniform1f(U.lip, look.lip); gl.uniform1f(U.gloss, look.gloss);
      gl.uniform1f(U.blush, look.blush); gl.uniform1f(U.glow, look.glow);
      gl.uniform3f(U.lipColor, look.lipColor[0] / 255, look.lipColor[1] / 255, look.lipColor[2] / 255);
      gl.uniform3f(U.blushColor, look.blushColor[0] / 255, look.blushColor[1] / 255, look.blushColor[2] / 255);
      gl.uniform1f(U.gray, look.gray); gl.uniform1f(U.bright, look.brightness); gl.uniform1f(U.contrast, look.contrast);
      gl.uniform1f(U.sat, look.saturation); gl.uniform1f(U.hue, (look.hue * Math.PI) / 180);
      gl.uniform4f(U.tint, look.tint[0] / 255, look.tint[1] / 255, look.tint[2] / 255, look.tint[3]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    grab() { // a 2D copy of the last frame, without any overlay
      const c = document.createElement("canvas"); c.width = W; c.height = H;
      c.getContext("2d").drawImage(canvas, 0, 0);
      return c;
    },
  };
}
