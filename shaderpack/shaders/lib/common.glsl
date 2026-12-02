// Shared helpers.
vec3 toLinear(vec3 c) { return pow(c, vec3(2.2)); }

// Squeezes the shadow map towards the player so nearby shadows get more texels.
vec3 distortShadow(vec3 p) {
	float f = length(p.xy) * 0.85 + 0.15;
	return vec3(p.xy / f, p.z * 0.25);
}

float bayer4(vec2 p) {
	ivec2 i = ivec2(mod(p, 4.0));
	int idx = i.x + i.y * 4;
	float m[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
	return m[idx] / 16.0;
}

// ---- hashes and value noise (shared by the water, the End sky and the Sift veil)
float siftHash11(float x) { return fract(sin(x * 127.1) * 43758.5453); }
float siftHash12(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float siftHash13(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }

float siftNoise1(float x) {
	float i = floor(x);
	float f = fract(x);
	return mix(siftHash11(i), siftHash11(i + 1.0), f * f * (3.0 - 2.0 * f));
}

float siftNoise2(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(siftHash12(i), siftHash12(i + vec2(1.0, 0.0)), f.x), mix(siftHash12(i + vec2(0.0, 1.0)), siftHash12(i + vec2(1.0, 1.0)), f.x), f.y);
}

float siftNoise3(vec3 p) {
	vec3 i = floor(p);
	vec3 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	float a = mix(mix(siftHash13(i), siftHash13(i + vec3(1.0, 0.0, 0.0)), f.x), mix(siftHash13(i + vec3(0.0, 1.0, 0.0)), siftHash13(i + vec3(1.0, 1.0, 0.0)), f.x), f.y);
	float b = mix(mix(siftHash13(i + vec3(0.0, 0.0, 1.0)), siftHash13(i + vec3(1.0, 0.0, 1.0)), f.x), mix(siftHash13(i + vec3(0.0, 1.0, 1.0)), siftHash13(i + vec3(1.0, 1.0, 1.0)), f.x), f.y);
	return mix(a, b, f.z);
}

float siftFbm2(vec2 p) {
	float v = 0.0;
	float a = 0.5;
	for (int i = 0; i < 4; i++) {
		v += siftNoise2(p) * a;
		p = p * 2.03 + vec2(17.1, 9.3);
		a *= 0.5;
	}
	return v / 0.9375;
}

float siftFbm3(vec3 p) {
	float v = 0.0;
	float a = 0.5;
	for (int i = 0; i < 4; i++) {
		v += siftNoise3(p) * a;
		p = p * 2.07 + vec3(17.1, 9.3, 4.7);
		a *= 0.5;
	}
	return v / 0.9375;
}

// Packs a unit normal into two 0..1 numbers (octahedral mapping) and back.
vec2 siftSignNotZero(vec2 v) { return vec2(v.x >= 0.0 ? 1.0 : -1.0, v.y >= 0.0 ? 1.0 : -1.0); }
vec2 siftEncodeNormal(vec3 n) {
	n /= abs(n.x) + abs(n.y) + abs(n.z);
	vec2 e = n.z >= 0.0 ? n.xy : (1.0 - abs(n.yx)) * siftSignNotZero(n.xy);
	return e * 0.5 + 0.5;
}
vec3 siftDecodeNormal(vec2 e) {
	e = e * 2.0 - 1.0;
	vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y));
	if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * siftSignNotZero(n.xy);
	return normalize(n);
}
