#include "/lib/settings.glsl"
#include "/lib/common.glsl"

uniform sampler2D gtexture;
uniform sampler2DShadow shadowtex0; // hardware-filtered: each lookup is already a smooth 2x2 comparison
const bool shadowHardwareFiltering = true;
uniform float wetness;
uniform vec3 shadowLightPosition;
uniform vec3 sunPosition;
uniform vec3 upPosition;
uniform vec3 fogColor;
uniform float fogStart;
uniform float fogEnd;
uniform float rainStrength;
uniform int worldTime;
uniform int isEyeInWater;
uniform vec4 entityColor;
uniform vec3 skyColor;
uniform mat4 gbufferModelView;
uniform mat4 gbufferModelViewInverse;

varying vec2 texcoord;
varying vec2 lmcoord;
varying vec4 glcolor;
varying vec3 normal;
varying vec3 viewPos;
varying vec4 shadowPos;
varying float blockId;
varying vec3 worldPos;
uniform float frameTimeCounter;

#include "/lib/endsky.glsl"
#include "/lib/light.glsl"
#include "/lib/sky.glsl"
#include "/lib/water.glsl"

#if defined SHADOWS && defined HAS_SHADOWS
float shadowAt(vec4 sp) {
	vec3 p = distortShadow(sp.xyz) * 0.5 + 0.5;
	if (any(lessThan(p, vec3(0.0))) || any(greaterThan(p, vec3(1.0)))) {
		return 1.0;
	}
	p.z -= 0.00008;
#if SHADOW_SAMPLES == 1
	float lit = shadow2D(shadowtex0, p).r;
#else
	// a small grid of filtered lookups: 2 = 4 lookups, 3 = 9, 4 = 16 (each one already blends 4 texels)
	float texel = 1.0 / float(shadowMapResolution);
	float mid = float(SHADOW_SAMPLES - 1) * 0.5;
	float lit = 0.0;
	for (int x = 0; x < SHADOW_SAMPLES; x++) {
		for (int y = 0; y < SHADOW_SAMPLES; y++) {
			vec2 off = (vec2(float(x), float(y)) - mid) * texel * 1.2;
			lit += shadow2D(shadowtex0, vec3(p.xy + off, p.z)).r;
		}
	}
	lit /= float(SHADOW_SAMPLES * SHADOW_SAMPLES);
#endif
	// fade out towards the edge of the shadow distance
	float edge = smoothstep(0.8, 1.0, length(sp.xy));
	return mix(lit, 1.0, edge);
}
#endif

// (each generated wrapper says which buffers this writes: water also writes its normal to colortex2)
void main() {
	vec4 albedo = texture2D(gtexture, texcoord) * glcolor;
#ifdef PROGRAM_WATER
	if (albedo.a < 0.01) discard;
#else
	if (albedo.a < 0.1) discard;
#endif
#ifdef PROGRAM_ENTITIES
	albedo.rgb = mix(albedo.rgb, entityColor.rgb, entityColor.a);
#endif
	albedo.rgb = toLinear(albedo.rgb);
#ifdef PROGRAM_WATER
	if (blockId == 10020.0) { // ichor: a slow, drifting oil film that never repeats, on top of the game's own tint
		vec2 q = worldPos.xz * 0.35;
		float t = frameTimeCounter * 0.12;
		float swirl = sin(q.x * 1.3 + t + sin(q.y * 0.9 - t * 0.7) * 1.8) + sin(q.y * 1.7 - t * 0.8 + sin(q.x * 0.6 + t) * 2.1)
			+ sin((q.x + q.y) * 0.45 + t * 0.5) * 1.5;
		vec3 film = 0.5 + 0.5 * cos(6.2831853 * (swirl * 0.16 + vec3(0.0, 0.33, 0.67)));
		albedo.rgb = mix(albedo.rgb, albedo.rgb * (0.55 + film * 0.9) + film * 0.06, 0.6);
		albedo.a = max(albedo.a, 0.9);
	}
	bool isWater = blockId == 10030.0;
	bool isLiquid = isWater || blockId == 10020.0;
	#ifdef WATER_FOG
	if (isWater && isEyeInWater == 0) { // a little clearer than vanilla: the depth tint is added later, by real depth
		albedo.a *= 0.8;
	}
	#endif
#endif

	vec3 direct, ambient;
	lightColors(direct, ambient);
	float skyL = lmcoord.y;
	float blockL = lmcoord.x;

	vec3 n = normalize(normal);
#if defined PROGRAM_WATER && defined WATER_WAVES
	float facing = (mat3(gbufferModelViewInverse) * n).y;
	if (isLiquid && abs(facing) > 0.5) { // the surface of water and ichor ripples, seen from above or from below (lighting
		// only: the surface itself stays flat, so blocks never pull apart or overlap)
		float slow = blockId == 10020.0 ? 0.6 : 1.0;
		float t = frameTimeCounter * slow * (1.0 + rainStrength * 0.6);
		float calm = 1.0 / (1.0 + length(viewPos) * 0.03); // far water calms down instead of shimmering
		vec3 wn = waveNormal(worldPos.xz * slow, t, 0.07 * WAVE_HEIGHT * calm * (1.0 + rainStrength));
		n = normalize(mat3(gbufferModelView) * (facing > 0.0 ? wn : wn * vec3(1.0, -1.0, 1.0)));
	}
#endif
	vec3 l = normalize(shadowLightPosition);
	float ndl = max(dot(n, l), 0.0);
	bool foliage = blockId >= 10000.0 && blockId <= 10002.0;
	if (foliage) {
		ndl = 0.45 + ndl * 0.4; // light passes through leaves and grass
	}

	float shadow = 1.0;
#if defined SHADOWS && defined HAS_SHADOWS
	if (ndl > 0.0 && skyL > 0.02) { // no shadow lookups where no sky light reaches (caves, indoors)
		shadow = shadowAt(shadowPos);
	}
	shadow = mix(1.0, shadow, SHADOW_STRENGTH);
#endif

	vec3 light = direct * ndl * shadow * smoothstep(0.02, 0.45, skyL);
	vec3 amb = ambient;
#ifdef SKY_LIGHTING
	// hemisphere light: sky colour from above, warm bounce from below
	float upness = dot(n, normalize(upPosition)) * 0.5 + 0.5;
	vec3 sky = toLinear(skyColor);
	sky = mix(vec3(dot(sky, vec3(0.3, 0.6, 0.1))), sky, 0.35); // only a hint of the sky's hue, so colours stay true
	vec3 skyAmb = mix(ambient, sky * dot(ambient, vec3(0.6)), 0.3) * 1.3;
	vec3 groundAmb = ambient * vec3(1.0, 0.85, 0.7) * 0.6;
	amb = mix(groundAmb, skyAmb, upness);
#endif
	light += amb * (0.15 + 0.85 * skyL * skyL);
	vec3 torch = mix(vec3(1.0), vec3(1.0, 0.72, 0.45), clamp(BLOCKLIGHT_WARMTH / 1.5, 0.0, 1.0));
	light += torch * pow(blockL, 2.4) * (1.6 + BLOCKLIGHT_WARMTH * 0.3);
	light += vec3(0.025); // never pitch black
	vec3 color = albedo.rgb * light;
	if (foliage) { // sunlight glowing through leaves and grass seen against the light
		float through = pow(max(dot(normalize(viewPos), l), 0.0), 4.0);
		color += albedo.rgb * direct * through * shadow * 0.35 * smoothstep(0.3, 0.9, skyL);
	}
#if defined WET_SURFACES && defined PROGRAM_TERRAIN && !defined DIM_NETHER
	// rain: ground open to the sky darkens with damp and gathers shallow puddles that mirror the sky
	float wet = wetness * smoothstep(0.85, 0.95, skyL) * smoothstep(0.6, 0.9, dot(n, normalize(upPosition)));
	if (wet > 0.01 && !foliage) {
		float puddle = smoothstep(0.45, 0.72, siftNoise2(worldPos.xz * 0.3));
		float w = wet * (0.35 + 0.65 * puddle);
		color *= 1.0 - 0.3 * w;
		vec3 wr = reflect(normalize(viewPos), n);
		float wf = 0.02 + 0.98 * pow(1.0 - max(dot(-normalize(viewPos), n), 0.0), 5.0);
		color = mix(color, skyFor(wr) * 0.8, wf * w * 0.85);
	}
#endif
	if (blockId == 10010.0) { // glowing blocks shine with their own colour (and feed the bloom)
		float lum = dot(albedo.rgb, vec3(0.3, 0.6, 0.1));
		color += albedo.rgb * (0.6 + lum * 2.4) * EMISSIVE_GLOW;
	}

#ifdef WATER_SHINE
#if defined PROGRAM_WATER && !defined DIM_NETHER
	vec3 r = reflect(normalize(viewPos), n);
	float spec = (pow(max(dot(r, l), 0.0), 120.0) * 2.5 + pow(max(dot(r, l), 0.0), 12.0) * 0.08) * shadow * smoothstep(0.3, 0.8, skyL);
	color += direct * spec * 1.5;
	float fresnel = pow(1.0 - max(dot(-normalize(viewPos), n), 0.0), 4.0);
	#ifdef WATER_REFLECTIONS
	if (!isLiquid) { // water and ichor get real reflections later; glass and ice just reflect the sky
		color = mix(color, skyFor(r) * 0.9, fresnel * 0.5 * smoothstep(0.3, 0.8, skyL));
	}
	#else
	color = mix(color, skyFor(r) * 0.9, fresnel * 0.7 * smoothstep(0.3, 0.8, skyL));
	#endif
	albedo.a = mix(albedo.a, 1.0, max(min(spec, 1.0), fresnel * 0.3));
#endif
#endif

	// fog, using the game's own fog colour and distances
	color = applyFog(color, viewPos);

	gl_FragData[0] = vec4(color, albedo.a);
#ifdef PROGRAM_WATER
	// for the composite pass: which liquid this is (1 = water, 0.5 = ichor, 0 = glass and the like), its surface
	// normal and how much sky it sees
	gl_FragData[1] = vec4(siftEncodeNormal(n), skyL, isWater ? 1.0 : blockId == 10020.0 ? 0.5 : 0.0);
#endif
}
