// Composite: everything that needs the finished picture and its depth. Water and ichor get screen-space reflections,
// refraction, a depth tint and caustics; the End gets its black hole sky; the Sift its veil; the sun and moon god rays.
#include "/lib/settings.glsl"
#include "/lib/common.glsl"

/*
const int colortex2Format = RGBA16;
const vec4 colortex2ClearColor = vec4(0.0, 0.0, 0.0, 0.0);
const bool colortex2Clear = true;
*/

uniform sampler2D colortex0;
uniform sampler2D colortex2;
uniform sampler2D depthtex0;
uniform sampler2D depthtex1;
uniform mat4 gbufferProjection;
uniform mat4 gbufferProjectionInverse;
uniform mat4 gbufferModelView;
uniform mat4 gbufferModelViewInverse;
uniform vec3 cameraPosition;
uniform vec3 shadowLightPosition;
uniform vec3 sunPosition;
uniform vec3 upPosition;
uniform vec3 skyColor;
uniform vec3 fogColor;
uniform float fogStart;
uniform float fogEnd;
uniform float rainStrength;
uniform float frameTimeCounter;
uniform float viewWidth;
uniform float viewHeight;
uniform int worldTime;
uniform int isEyeInWater;
uniform ivec2 eyeBrightnessSmooth;
uniform float far;

varying vec2 texcoord;

#include "/lib/endsky.glsl"
#include "/lib/light.glsl"
#include "/lib/sky.glsl"

vec3 viewFromScreen(vec2 uv, float depth) {
	vec4 p = gbufferProjectionInverse * vec4(vec3(uv, depth) * 2.0 - 1.0, 1.0);
	return p.xyz / p.w;
}

vec3 screenFromView(vec3 v) {
	vec4 p = gbufferProjection * vec4(v, 1.0);
	return (p.xyz / p.w) * 0.5 + 0.5;
}

// Rippling caustic light at world point p: the pattern lies on the surface above and is carried down along the light
// direction (L, world space, pointing at the sun), so it stays put as you move and slants with the sun.
float caustic(vec3 p, vec3 L, float scale, float t) {
	vec2 q = (p.xz - L.xz * (p.y / max(L.y, 0.25))) * scale;
	float c1 = siftNoise2(q + vec2(t * 0.6, t * 0.3));
	float c2 = siftNoise2(q * 1.7 - vec2(t * 0.4, -t * 0.5));
	return pow(1.0 - abs(c1 - c2), 6.0);
}

#ifdef SSAO
// The surface normal at a pixel, rebuilt from depth (using whichever neighbour is on the same surface).
vec3 normalFromDepth(vec2 uv, vec3 p) {
	vec2 px = vec2(1.0 / viewWidth, 1.0 / viewHeight);
	vec3 r = viewFromScreen(uv + vec2(px.x, 0.0), texture2D(depthtex0, uv + vec2(px.x, 0.0)).r) - p;
	vec3 l = p - viewFromScreen(uv - vec2(px.x, 0.0), texture2D(depthtex0, uv - vec2(px.x, 0.0)).r);
	vec3 u = viewFromScreen(uv + vec2(0.0, px.y), texture2D(depthtex0, uv + vec2(0.0, px.y)).r) - p;
	vec3 d = p - viewFromScreen(uv - vec2(0.0, px.y), texture2D(depthtex0, uv - vec2(0.0, px.y)).r);
	vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
	return dot(n, p) > 0.0 ? -n : n;
}

// Ambient occlusion: how much of the open half-space above this point is blocked by nearby geometry. A fixed set of 8
// directions (no per-pixel noise, so no speckle), spread from close to far.
float ambientOcclusion(vec2 uv, vec3 p) {
	vec3 n = normalFromDepth(uv, p);
	vec3 tng = normalize(cross(n, abs(n.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
	vec3 btn = cross(n, tng);
	float radius = 0.7;
	float occ = 0.0;
	for (int i = 0; i < 8; i++) {
		float a = float(i) * 2.399963;
		float z = (float(i) + 0.5) / 8.0;
		float rr = sqrt(1.0 - z * z);
		vec3 dir = tng * (cos(a) * rr) + btn * (sin(a) * rr) + n * z;
		vec3 sp = p + dir * radius * mix(0.25, 1.0, float(i) / 7.0);
		vec3 ss = screenFromView(sp);
		float sceneZ = viewFromScreen(ss.xy, texture2D(depthtex0, ss.xy).r).z;
		float inRange = smoothstep(0.0, 1.0, radius / max(abs(p.z - sceneZ), 0.001));
		occ += (sceneZ >= sp.z + 0.02 ? 1.0 : 0.0) * inRange;
	}
	return 1.0 - occ / 8.0;
}
#endif

#ifdef WATER_REFLECTIONS
// Marches the reflected ray across the screen until it passes behind something that is not water itself (so it never
// "hits" the sea floor seen through the water, or its own surface). rgb = what it hit, a = confidence.
vec4 traceReflection(vec3 origin, vec3 dir) {
	float stepLen = 0.3 + length(origin) * 0.02;
	vec3 p = origin + dir * stepLen;
	vec3 lastP = origin;
	for (int i = 0; i < REFLECTION_STEPS; i++) {
		vec3 s = screenFromView(p);
		if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0 || p.z > -0.05) {
			break;
		}
		float sceneDepth = texture2D(depthtex0, s.xy).r;
		if (s.z > sceneDepth && sceneDepth < 1.0 && texture2D(colortex2, s.xy).a < 0.25) {
			// passed behind solid scenery: refine between the last two steps, then check it is a real hit
			vec3 a = lastP;
			vec3 b = p;
			for (int j = 0; j < 5; j++) {
				vec3 m = (a + b) * 0.5;
				vec3 ms = screenFromView(m);
				if (ms.z > texture2D(depthtex0, ms.xy).r) b = m; else a = m;
			}
			vec3 hs = screenFromView(b);
			float sceneZ = viewFromScreen(hs.xy, texture2D(depthtex0, hs.xy).r).z;
			if (abs(b.z - sceneZ) < stepLen * 2.0 + 0.3) {
				vec2 edge = smoothstep(vec2(0.0), vec2(0.1), hs.xy) * (1.0 - smoothstep(vec2(0.9), vec2(1.0), hs.xy));
				float travel = 1.0 - smoothstep(0.6, 1.0, float(i) / float(REFLECTION_STEPS));
				return vec4(texture2D(colortex0, hs.xy).rgb, edge.x * edge.y * travel);
			}
			break;
		}
		lastP = p;
		stepLen *= 1.18;
		p += dir * stepLen;
	}
	return vec4(0.0);
}
#endif

/* DRAWBUFFERS:0 */
void main() {
	vec2 uv = texcoord;
	float t = frameTimeCounter;
#ifdef UNDERWATER_WOBBLE
	if (isEyeInWater == 1) {
		uv += vec2(sin(uv.y * 22.0 + t * 1.9), cos(uv.x * 18.0 + t * 1.6)) * 0.0016;
	}
#endif
	vec3 color = texture2D(colortex0, uv).rgb;
#ifdef UNDERWATER_REALISM
	if (isEyeInWater == 1) { // a faint colour fringe towards the edges, as through a diving mask
		vec2 fringe = (uv - 0.5) * 0.0035;
		color.r = texture2D(colortex0, uv + fringe).r;
		color.b = texture2D(colortex0, uv - fringe).b;
	}
#endif
	float depth0 = texture2D(depthtex0, uv).r;
	vec3 viewPos = viewFromScreen(uv, depth0);
	vec3 viewDir = normalize(viewPos);
	vec3 direct, ambient;
	lightColors(direct, ambient);

#ifdef SSAO
	// soft contact shadows nearby (not on the held item, the sky or water surfaces)
	if (depth0 < 1.0 && depth0 > 0.56 && texture2D(colortex2, uv).a < 0.25) {
		float dist = length(viewPos);
		float fade = 1.0 - smoothstep(16.0, 40.0, dist);
		if (fade > 0.0) {
			color *= mix(1.0, ambientOcclusion(uv, viewPos), SSAO_STRENGTH * fade);
		}
	}
#endif

	// ---- the sky itself
	if (depth0 >= 1.0) {
#if defined DIM_END && defined END_BLACK_HOLE
		color = endSky(normalize(mat3(gbufferModelViewInverse) * viewDir));
#endif
#ifdef DIM_SIFT
		color += siftVeil(normalize(mat3(gbufferModelViewInverse) * viewDir), SIFT_VEIL * (0.35 + 0.65 * siftEndure()) * (1.0 - rainStrength));
#endif
	}

	// ---- water and ichor
	vec4 liquid = texture2D(colortex2, uv);
	if (liquid.a > 0.25 && isEyeInWater == 0) {
		bool ichor = liquid.a < 0.75;
		vec3 n = siftDecodeNormal(liquid.rg);
		float skyL = liquid.b;
		float depth1 = texture2D(depthtex1, uv).r;

#ifdef WATER_REFRACTION
		// look through the surface a little off true, along the waves (but never at things in front of the water)
		vec2 ruv = uv + n.xy * 0.012 / max(length(viewPos) * 0.15, 1.0);
		if (texture2D(colortex2, ruv).a > 0.25 && texture2D(depthtex1, ruv).r > depth0) {
			color = texture2D(colortex0, ruv).rgb;
			depth1 = texture2D(depthtex1, ruv).r;
		}
#endif
		vec3 bottom = viewFromScreen(uv, depth1);
		float thick = depth1 >= 1.0 ? 64.0 : max(length(bottom) - length(viewPos), 0.0);

#ifdef WATER_CAUSTICS
		// light rippling on the bottom of shallow water
		if (depth1 < 1.0 && !ichor) {
			vec3 bw = (gbufferModelViewInverse * vec4(bottom, 1.0)).xyz + cameraPosition;
			float ripple = caustic(bw, vec3(0.0, 1.0, 0.0), 0.9, t);
			float near = 1.0 - smoothstep(16.0, 40.0, length(bottom)); // only close by, where it reads as light
			color += color * direct * ripple * 0.15 * smoothstep(0.3, 0.8, skyL) * exp(-thick * 0.3) * near;
		}
#endif
#ifdef WATER_FOG
		// clear in the shallows, fading to deep colour with depth
		vec3 absorb = (ichor ? vec3(0.20, 0.11, 0.07) : vec3(0.22, 0.07, 0.045)) * 0.6;
		vec3 deep = (ichor ? vec3(0.05, 0.14, 0.17) : vec3(0.03, 0.10, 0.17)) * (ambient * 2.0 + direct * 0.3 * skyL + 0.04);
		vec3 keep = exp(-absorb * min(thick, 48.0));
		color = color * keep + deep * (1.0 - keep);
#endif
#ifdef WATER_REFLECTIONS
		vec3 r = reflect(viewDir, n);
		float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(-viewDir, n), 0.0), 5.0);
		fresnel = ichor ? fresnel * 0.8 : fresnel;
		vec3 sky = skyFor(r) * smoothstep(0.15, 0.7, skyL);
		// only trace where the reflection will show: not straight down (faint), not back towards the camera
		vec4 hit = r.z < 0.0 && fresnel > 0.04 ? traceReflection(viewPos, r) : vec4(0.0);
		vec3 refl = mix(sky, hit.rgb, hit.a);
		color = mix(color, refl, clamp(fresnel * 0.85, 0.0, 1.0));
#endif
	}

#ifdef UNDERWATER_REALISM
	// ---- under water (or, in the Sift, under ichor)
	if (isEyeInWater == 1) {
	#ifdef DIM_SIFT
		bool inIchor = true;
	#else
		bool inIchor = false;
	#endif
		vec3 worldDir = normalize(mat3(gbufferModelViewInverse) * viewDir);
		vec3 L = normalize(mat3(gbufferModelViewInverse) * shadowLightPosition);
		float eyeSky = float(eyeBrightnessSmooth.y) / 240.0;
		float dist = depth0 >= 1.0 ? far : length(viewPos);
		// how fast each colour fades with distance: red first, then green; ichor is thick and murky
		vec3 absorb = (inIchor ? vec3(0.22, 0.13, 0.11) : vec3(0.10, 0.038, 0.026)) / UNDERWATER_CLARITY + 0.01;
		vec3 tint = inIchor ? vec3(0.10, 0.30, 0.36) : vec3(0.04, 0.20, 0.34);
		vec3 lightHere = ambient * 1.6 + direct * 0.2 * eyeSky + 0.015;
		vec3 inscatter = tint * lightHere * (0.25 + 0.75 * eyeSky);
		float t2 = frameTimeCounter;

		// the surface seen from below: a window onto the sky straight up, a mirror of the depths beyond the critical angle
		vec4 surf = texture2D(colortex2, uv);
		if (surf.a > 0.25) {
			vec3 n = siftDecodeNormal(surf.rg);
			if (dot(n, viewDir) > 0.0) n = -n;
			float cosI = clamp(dot(-viewDir, n), 0.0, 1.0);
			float sinT = sqrt(1.0 - cosI * cosI) * 1.333;
			float mirror = max(smoothstep(0.9, 1.0, sinT), 0.02 + 0.98 * pow(1.0 - cosI, 5.0) * 0.3);
	#ifdef WATER_REFRACTION
			vec2 ruv = uv + n.xy * 0.03;
			if (texture2D(colortex2, ruv).a > 0.25) color = texture2D(colortex0, ruv).rgb;
	#endif
			color *= 1.25; // the bright world above, seen through the window
			vec3 depths = inscatter * 0.8;
	#ifdef WATER_REFLECTIONS
			vec3 r = reflect(viewDir, n);
			vec4 hit = r.z < 0.0 ? traceReflection(viewPos, r) : vec4(0.0);
			depths = mix(depths, hit.rgb, hit.a);
	#endif
			color = mix(color, depths, mirror);
		}

	#ifdef WATER_CAUSTICS
		// sunlight rippling over everything down here
		if (depth0 < 1.0 && surf.a < 0.25) {
			vec3 wp = (gbufferModelViewInverse * vec4(viewPos, 1.0)).xyz + cameraPosition;
			float c = caustic(wp, L, inIchor ? 0.6 : 0.9, t2 * (inIchor ? 0.5 : 1.0));
			color += color * direct * c * (inIchor ? 0.18 : 0.45) * eyeSky * (1.0 - smoothstep(10.0, 32.0, dist));
		}
	#endif

		// light fades with distance, colour by colour, into the glow of the water itself
		vec3 keep = exp(-absorb * dist);
		color = color * keep + inscatter * (1.0 - keep);

	#ifdef UNDERWATER_SHAFTS
		// light shafts: march along the view ray through the water, adding light wherever a beam passes
		if (L.y > 0.08 && eyeSky > 0.05) {
			float maxD = min(dist, inIchor ? 14.0 : 30.0);
			float stepL = maxD / 12.0;
			vec3 beams = vec3(0.0);
			for (int i = 0; i < 12; i++) {
				float d = (float(i) + 0.5) * stepL;
				vec3 p = cameraPosition + worldDir * d;
				float beam = smoothstep(0.25, 0.9, caustic(p, L, 0.22, t2 * 0.35));
				beams += beam * exp(-absorb * d) * stepL;
			}
			float towards = 0.35 + 0.65 * pow(max(dot(worldDir, L), 0.0), 3.0);
			vec3 beamCol = inIchor ? vec3(0.35, 0.9, 0.85) : vec3(0.75, 0.95, 1.0);
			color += beamCol * direct * beams * towards * 0.035 * eyeSky * (1.0 - rainStrength * 0.6);
		}
	#endif

	#ifdef UNDERWATER_PARTICLES
		// drifting specks (in ichor: little glowing souls), a few layers deep
		for (int k = 0; k < 4; k++) {
			float d = 1.2 + float(k) * 2.1;
			if (d > dist) break;
			vec3 drift = vec3(t2 * 0.05, t2 * (inIchor ? 0.12 : 0.02), t2 * 0.04);
			float sz = 0.8;
			vec3 cell = floor((cameraPosition + worldDir * d + drift) / sz);
			float h = siftHash13(cell + float(k) * 17.0);
			if (h > 0.82) {
				vec3 jitter = vec3(siftHash13(cell + 1.3), siftHash13(cell + 2.7), siftHash13(cell + 4.1)) * 0.6 + 0.2;
				vec3 rel = (cell + jitter) * sz - drift - cameraPosition;
				float along = dot(rel, worldDir);
				float off = length(rel - worldDir * along) / max(along, 0.2);
				float mote = smoothstep(0.006, 0.0015, off) * smoothstep(0.3, 0.8, along);
				vec3 moteCol = inIchor ? mix(vec3(0.3, 1.0, 0.9), vec3(1.0, 0.5, 0.95), siftHash13(cell + 9.0)) * 0.9
					: vec3(0.7, 0.85, 0.9) * (lightHere * 1.5 + 0.05);
				color += moteCol * mote * exp(-absorb.g * along);
			}
		}
	#endif
		// a little darker at the edges of the view
		vec2 v = uv - 0.5;
		color *= 1.0 - dot(v, v) * 0.5;
	}
#endif

#ifdef GODRAYS
#if defined DIM_OVERWORLD || defined DIM_SIFT
	// light shafts: how much open sky lies between this pixel and the sun (or moon) on screen
	vec3 lp = normalize(shadowLightPosition);
	if (lp.z < 0.0 && isEyeInWater == 0) {
		vec3 ls = screenFromView(lp * 100.0);
		vec2 delta = (ls.xy - uv) / 10.0;
		vec2 s = uv + delta * 0.5;
		float rays = 0.0;
		for (int i = 0; i < 10; i++) {
			vec2 c = clamp(s, 0.0, 1.0);
			rays += texture2D(depthtex0, c).r >= 1.0 ? 1.0 : 0.0;
			s += delta;
		}
		rays /= 10.0;
		float facing = pow(max(dot(viewDir, lp), 0.0), 4.0);
		color += direct * rays * facing * 0.1 * GODRAY_STRENGTH * (1.0 - rainStrength * 0.8);
	}
#endif
#endif

#if defined DIM_END && defined END_LIGHTNING
	color += vec3(0.25, 0.1, 0.45) * endFlash() * 0.06; // the whole view flickers violet with each strike
#endif
	gl_FragData[0] = vec4(color, 1.0);
}
