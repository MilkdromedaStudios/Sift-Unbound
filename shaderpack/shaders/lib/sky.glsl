// Sky gradient and atmospheric haze. Expects: skyColor, fogColor, sunPosition, upPosition, fogStart, fogEnd,
// isEyeInWater, rainStrength, gbufferModelViewInverse, and endsky.glsl.

vec3 skyGradient(vec3 dir) {
	float up = dot(dir, normalize(upPosition));
	vec3 zenith = toLinear(skyColor) * 0.85;
	vec3 horizon = toLinear(fogColor) * 1.05;
	vec3 sky = mix(horizon, zenith, smoothstep(-0.05, 0.55, up));
	float sunGlow = max(dot(dir, normalize(sunPosition)), 0.0);
	sky += vec3(1.0, 0.75, 0.45) * (pow(sunGlow, 8.0) * 0.35 + pow(sunGlow, 64.0) * 0.8) * (1.0 - rainStrength);
#if !defined DIM_NETHER && !defined DIM_END
	// dawn and dusk: light grazing through the thick air near the horizon glows orange, strongest around the sun
	float sunUp = dot(normalize(sunPosition), normalize(upPosition));
	float twilight = 1.0 - smoothstep(0.0, 0.3, abs(sunUp + 0.03));
	float band = exp(-max(up, 0.0) * 7.0) * smoothstep(-0.25, 0.0, up);
	sky += vec3(1.0, 0.42, 0.16) * twilight * band * (0.15 + 0.85 * pow(sunGlow, 3.0)) * 0.7 * (1.0 - rainStrength);
#endif
	return sky * 1.25;
}

// The whole sky in view-space direction dir (what water reflects when nothing on screen is in the way).
vec3 skyFor(vec3 dir) {
#if defined DIM_END
	return endSky(normalize(mat3(gbufferModelViewInverse) * dir));
#elif defined DIM_NETHER
	return toLinear(fogColor) * 1.1;
#else
	return skyGradient(dir);
#endif
}

// What distant land fades into.
vec3 fogSky(vec3 dir) {
#if defined DIM_END
	return endBackdrop(normalize(mat3(gbufferModelViewInverse) * dir)) * 1.6 + toLinear(fogColor) * 0.3;
#else
	return skyGradient(dir) * 0.9;
#endif
}

vec3 applyFog(vec3 color, vec3 viewPos) {
	float dist = length(viewPos);
#ifdef UNDERWATER_REALISM
	if (isEyeInWater == 1) { // under water or ichor the composite pass fades the view by real distance instead
		return color;
	}
#endif
	if (isEyeInWater != 0) { // under water or in lava: the game's own thick fog
		float f = clamp((dist - fogStart) / max(fogEnd - fogStart, 1.0), 0.0, 1.0);
		return mix(color, toLinear(fogColor), f);
	}
	// haze that thickens with distance and fills in completely at the edge of the render distance
	// the air is thicker low down: haze pools in valleys and thins looking up towards hills and sky
	float rise = max(dot(normalize(viewPos), normalize(upPosition)) * dist, 0.0) * 0.03;
	float heightFalloff = rise > 0.001 ? (1.0 - exp(-rise)) / rise : 1.0;
	float haze = 1.0 - exp(-dist * 0.0022 * FOG_DENSITY * (1.0 + rainStrength * 3.0) * heightFalloff);
	float edge = smoothstep(fogEnd * 0.75, fogEnd, dist);
	float f = clamp(max(haze, edge), 0.0, 1.0);
	return mix(color, fogSky(normalize(viewPos)), f);
}
