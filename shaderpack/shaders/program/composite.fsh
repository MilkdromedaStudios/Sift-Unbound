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

#ifdef WATER_REFLECTIONS
// Marches the reflected ray across the screen until it passes behind something. rgb = what it hit, a = confidence.
vec4 traceReflection(vec3 origin, vec3 dir, float jitter) {
	float stepLen = 0.35 + length(origin) * 0.025;
	vec3 p = origin + dir * stepLen * (0.5 + jitter);
	vec3 lastP = origin;
	for (int i = 0; i < REFLECTION_STEPS; i++) {
		vec3 s = screenFromView(p);
		if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0 || p.z > -0.05) {
			break;
		}
		float sceneDepth = texture2D(depthtex1, s.xy).r;
		if (s.z > sceneDepth && sceneDepth < 1.0) {
			// passed behind the scene: refine between the last two steps, then check it is a real hit
			vec3 a = lastP;
			vec3 b = p;
			for (int j = 0; j < 4; j++) {
				vec3 m = (a + b) * 0.5;
				vec3 ms = screenFromView(m);
				if (ms.z > texture2D(depthtex1, ms.xy).r) b = m; else a = m;
			}
			vec3 hs = screenFromView(b);
			float sceneZ = viewFromScreen(hs.xy, texture2D(depthtex1, hs.xy).r).z;
			if (abs(b.z - sceneZ) < stepLen * 2.5 + 0.4) {
				vec2 edge = smoothstep(vec2(0.0), vec2(0.08), hs.xy) * (1.0 - smoothstep(vec2(0.92), vec2(1.0), hs.xy));
				return vec4(texture2D(colortex0, hs.xy).rgb, edge.x * edge.y);
			}
			break;
		}
		lastP = p;
		stepLen *= 1.22;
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
	float depth0 = texture2D(depthtex0, uv).r;
	vec3 viewPos = viewFromScreen(uv, depth0);
	vec3 viewDir = normalize(viewPos);
	vec3 direct, ambient;
	lightColors(direct, ambient);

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
		vec2 ruv = uv + n.xy * 0.035 / max(length(viewPos) * 0.15, 1.0);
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
			vec2 cp = bw.xz * 0.9;
			float c1 = siftNoise2(cp + vec2(t * 0.6, t * 0.3));
			float c2 = siftNoise2(cp * 1.7 - vec2(t * 0.4, -t * 0.5));
			float caustic = pow(1.0 - abs(c1 - c2), 8.0);
			color += color * direct * caustic * 0.35 * smoothstep(0.3, 0.8, skyL) * exp(-thick * 0.25);
		}
#endif
#ifdef WATER_FOG
		// clear in the shallows, fading to deep colour with depth
		vec3 absorb = ichor ? vec3(0.30, 0.16, 0.10) : vec3(0.38, 0.11, 0.07);
		vec3 deep = (ichor ? vec3(0.03, 0.10, 0.12) : vec3(0.012, 0.05, 0.08)) * (ambient * 2.0 + direct * 0.25 * skyL);
		vec3 keep = exp(-absorb * thick);
		color = color * keep + deep * (1.0 - keep);
#endif
#ifdef WATER_REFLECTIONS
		vec3 r = reflect(viewDir, n);
		float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(-viewDir, n), 0.0), 5.0);
		fresnel = ichor ? fresnel * 0.8 : fresnel;
		vec3 sky = skyFor(r) * smoothstep(0.15, 0.7, skyL);
		vec4 hit = traceReflection(viewPos, r, bayer4(gl_FragCoord.xy));
		vec3 refl = mix(sky, hit.rgb, hit.a);
		color = mix(color, refl, clamp(fresnel, 0.0, 1.0));
#endif
	}

#ifdef GODRAYS
#if defined DIM_OVERWORLD || defined DIM_SIFT
	// light shafts: how much open sky lies between this pixel and the sun (or moon) on screen
	vec3 lp = normalize(shadowLightPosition);
	if (lp.z < 0.0 && isEyeInWater == 0) {
		vec3 ls = screenFromView(lp * 100.0);
		vec2 delta = (ls.xy - uv) / 16.0;
		vec2 s = uv + delta * bayer4(gl_FragCoord.xy);
		float rays = 0.0;
		for (int i = 0; i < 16; i++) {
			vec2 c = clamp(s, 0.0, 1.0);
			rays += texture2D(depthtex0, c).r >= 1.0 ? 1.0 : 0.0;
			s += delta;
		}
		rays /= 16.0;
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
