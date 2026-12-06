#version 460 core
// The website's hero effect: a liquid ripple that follows the finger and a
// gold-edged wipe between photos. Same maths as web/lib/shop-engine.ts.
#include <flutter/runtime_effect.glsl>

uniform vec2 res;   // widget size in pixels
uniform vec2 m;     // finger, 0..1
uniform float pr;   // wipe progress 0..1
uniform float tm;   // seconds
uniform float hv;   // touch strength 0..1
uniform float c0;   // focus x of photo 0
uniform float c1;   // focus x of photo 1
uniform vec2 r0;    // photo 0 size
uniform vec2 r1;    // photo 1 size
uniform sampler2D t0;
uniform sampler2D t1;

out vec4 fragColor;

vec2 cover(vec2 uv, vec2 ir, float fc) {
  float sr = res.x / res.y, a = ir.x / ir.y;
  vec2 s = sr > a ? vec2(1.0, a / sr) : vec2(sr / a, 1.0);
  vec2 o = vec2(clamp(fc - s.x * 0.5, 0.0, 1.0 - s.x), 0.5 - s.y * 0.5);
  return clamp(uv * s + o, 0.0, 1.0);
}
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
}

void main() {
  vec2 uv = FlutterFragCoord().xy / res;
  vec2 as = vec2(res.x / res.y, 1.0);
  float w = sin(uv.y * 7.0 + tm * 0.9) * 0.0035 + sin(uv.x * 9.0 - tm * 0.7 + uv.y * 3.0) * 0.0025;
  float d = distance(uv * as, m * as);
  float rp = sin(d * 36.0 - tm * 5.0) * exp(-d * 5.0) * 0.011 * hv;
  vec2 dir = normalize(uv - m + 1e-4);
  vec2 du = uv + vec2(w, w * 0.6) + dir * rp;
  float nz = n(uv * 4.0 + tm * 0.08) * 0.65 + n(uv * 13.0) * 0.35;
  float e = pr * 1.5 - 0.25;
  float k = smoothstep(e - 0.1, e + 0.1, nz * 0.55 + (1.0 - uv.x) * 0.45);
  float mv = 1.0 - k;
  float bl = mv * (1.0 - mv);
  vec2 of = vec2(bl * 0.12, 0.0);
  float ca = bl * 0.012;
  vec4 a = texture(t0, cover(du - of, r0, c0));
  a.r = texture(t0, cover(du - of + vec2(ca, 0.0), r0, c0)).r;
  a.b = texture(t0, cover(du - of - vec2(ca, 0.0), r0, c0)).b;
  vec4 b = texture(t1, cover(du + of, r1, c1));
  b.r = texture(t1, cover(du + of + vec2(ca, 0.0), r1, c1)).r;
  b.b = texture(t1, cover(du + of - vec2(ca, 0.0), r1, c1)).b;
  vec4 c = mix(a, b, mv);
  float g = pow(1.0 - abs(mv * 2.0 - 1.0), 8.0) * step(0.002, mv) * step(mv, 0.998);
  c.rgb += vec3(0.85, 0.7, 0.4) * g * 1.1;
  c.rgb += exp(-d * 3.5) * 0.05 * hv;
  fragColor = vec4(c.rgb, 1.0);
}
