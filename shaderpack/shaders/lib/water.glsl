// Water and ichor ripples: a gentle height field used only to light the surface (normals); the blocks never move.
// 10030 = water, 10020 = ichor.

// Height of the waves at a world position, roughly 0..1: three long swells crossing each other plus two layers of chop.
float waveHeight(vec2 p, float t) {
	float h = sin(dot(p, vec2(0.80, 0.60)) * 0.85 + t * 1.10) * 0.32;
	h += sin(dot(p, vec2(-0.50, 0.86)) * 1.55 + t * 1.55) * 0.20;
	h += sin(dot(p, vec2(0.95, -0.31)) * 2.90 + t * 2.30) * 0.10;
	h += (siftNoise2(p * 1.10 + vec2(t * 0.35, t * 0.20)) - 0.5) * 0.34;
	h += (siftNoise2(p * 3.30 - vec2(t * 0.55, -t * 0.40)) - 0.5) * 0.06;
	return h * 0.55 + 0.5;
}

// World-space normal of the wavy surface. Ichor is thicker: slower, longer waves.
vec3 waveNormal(vec2 p, float t, float strength) {
	float e = 0.06;
	float h = waveHeight(p, t);
	float hx = waveHeight(p + vec2(e, 0.0), t);
	float hz = waveHeight(p + vec2(0.0, e), t);
	return normalize(vec3((h - hx) / e * strength, 1.0, (h - hz) / e * strength));
}
