#include "/lib/settings.glsl"
#include "/lib/common.glsl"

uniform sampler2D gtexture;
uniform vec3 sunPosition;
uniform vec3 shadowLightPosition;
uniform vec3 upPosition;
uniform vec3 fogColor;
uniform vec3 skyColor;
uniform float fogStart;
uniform float fogEnd;
uniform float rainStrength;
uniform int worldTime;
uniform int isEyeInWater;
uniform float frameTimeCounter;
uniform mat4 gbufferModelViewInverse;

varying vec2 texcoord;
varying vec2 lmcoord;
varying vec4 glcolor;
varying vec3 viewPos;
varying vec3 worldNormal;

#include "/lib/endsky.glsl"
#include "/lib/light.glsl"
#include "/lib/sky.glsl"

void main() {
#if defined PROGRAM_BASIC || defined PROGRAM_SKYBASIC
	vec4 c = glcolor;
#else
	vec4 c = texture2D(gtexture, texcoord) * glcolor;
#endif

#if defined PROGRAM_SKYBASIC
	// a gradient sky built from the game's own sky and fog colours, with a glow around the sun
	#if defined DIM_END
		#ifdef END_BLACK_HOLE
	c.rgb = vec3(0.0); // the composite pass paints the whole End sky; no need to draw it twice
		#else
	c.rgb = endSky(normalize(mat3(gbufferModelViewInverse) * normalize(viewPos)));
		#endif
	#elif defined DIM_NETHER
	c.rgb = toLinear(c.rgb) * 1.2;
	#else
	c.rgb = skyGradient(normalize(viewPos));
	#endif
#elif defined PROGRAM_SKYTEXTURED || defined PROGRAM_EMISSIVE
	c.rgb = toLinear(c.rgb) * 1.6; // sun, moon, glowing eyes, beacon beams
#elif defined PROGRAM_CLOUDS
	vec3 direct, ambient;
	lightColors(direct, ambient);
	vec3 base = toLinear(c.rgb);
	#ifdef CLOUD_SHADING
	// blocky clouds lit like big soft blocks: faces turned to the sun (or moon) are bright, the rest take the sky's light,
	// undersides are darkest, and the edges glow a little when you look towards the light through them
	vec3 L = normalize(mat3(gbufferModelViewInverse) * shadowLightPosition);
	vec3 wn = normalize(worldNormal);
	float sunlit = max(dot(wn, L), 0.0);
	float skyFace = 0.55 + 0.45 * wn.y;
	float through = pow(max(dot(normalize(mat3(gbufferModelViewInverse) * viewPos), L), 0.0), 6.0);
	c.rgb = base * (ambient * 1.5 * skyFace + direct * (0.12 + 0.5 * sunlit + 0.35 * through));
	#else
	c.rgb = base * (ambient * 1.4 + direct * 0.35);
	#endif
	c.a *= CLOUD_OPACITY;
#elif defined PROGRAM_WEATHER
	c.rgb = toLinear(c.rgb);
	c.a *= 0.55;
#else
	if (c.a < 0.1) discard;
	vec3 direct, ambient;
	lightColors(direct, ambient);
	c.rgb = toLinear(c.rgb) * (ambient + direct * 0.4 * lmcoord.y + vec3(1.0, 0.8, 0.6) * lmcoord.x * 1.4 + 0.05);
#endif

#if !defined PROGRAM_SKYBASIC && !defined PROGRAM_SKYTEXTURED
	#ifdef PROGRAM_CLOUDS
	c.rgb = mix(c.rgb, applyFog(c.rgb, viewPos), 0.5);
	#else
	c.rgb = applyFog(c.rgb, viewPos);
	#endif
#endif
	gl_FragData[0] = c;
}
