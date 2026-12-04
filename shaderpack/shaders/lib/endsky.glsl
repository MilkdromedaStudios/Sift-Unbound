// The End's sky: a huge purple black hole with a swirling accretion disc and an Einstein ring, a lensed starfield and
// nebula behind it, and violet lightning crackling out of it. Expects: frameTimeCounter.

// Where the black hole hangs (a world-space direction: high in the north-western sky).
vec3 holeDir() { return normalize(vec3(-0.35, 0.42, -0.84)); }

// Lightning strike timing: 0 most of the time, then a bright flash with a couple of restrikes. seed names the strike.
float endStrike(out float seed, out float age) {
	float period = LIGHTNING_INTERVAL;
	float t = frameTimeCounter;
	float slot = floor(t / period);
	seed = slot;
	age = t - slot * period - siftHash11(slot + 3.7) * max(period - 1.2, 0.1);
	if (age < 0.0 || age > 1.1) return 0.0;
	float f = exp(-age * 9.0);
	f += step(0.17, age) * 0.75 * exp(-max(age - 0.17, 0.0) * 14.0);
	f += step(0.42, age) * step(0.45, siftHash11(slot + 9.1)) * 0.55 * exp(-max(age - 0.42, 0.0) * 16.0);
	return f;
}

// How brightly the last strike lights the world right now (0..~1.5).
float endFlash() {
#ifdef END_LIGHTNING
	float seed, age;
	return endStrike(seed, age);
#else
	return 0.0;
#endif
}

// One jagged bolt from a to b (in the hole's tangent plane), pinned at both ends. Returns x = core, y = glow.
vec2 bolt(vec2 p, vec2 a, vec2 b, float seed, float width) {
	vec2 ab = b - a;
	float len = length(ab);
	vec2 dir = ab / len;
	vec2 ap = p - a;
	float s = dot(ap, dir) / len;
	if (s < -0.05 || s > 1.05) return vec2(0.0);
	float perp = dot(ap, vec2(-dir.y, dir.x));
	float off = (siftNoise1(s * 5.0 + seed * 13.0) - 0.5) * 0.30 + (siftNoise1(s * 17.0 + seed * 7.0) - 0.5) * 0.12
		+ (siftNoise1(s * 53.0 + seed * 3.0) - 0.5) * 0.05;
	off *= len * sin(clamp(s, 0.0, 1.0) * 3.14159);
	float d = abs(perp - off);
	float taper = 1.0 - clamp(s, 0.0, 1.0) * 0.6;
	return vec2(smoothstep(width * taper, 0.0, d), exp(-d / (width * 9.0)) * taper);
}

// The far background: a dim violet nebula. Also what the End's fog fades distant land into.
vec3 endBackdrop(vec3 d) {
	float n = siftFbm3(d * 2.6 + vec3(0.0, frameTimeCounter * 0.004, 0.0));
	float wisps = pow(siftFbm3(d * 6.0 - vec3(frameTimeCounter * 0.006)), 3.0);
	vec3 col = mix(vec3(0.012, 0.004, 0.03), vec3(0.11, 0.03, 0.2), n);
	col += vec3(0.25, 0.08, 0.4) * wisps * 0.6;
	col *= 0.6 + 0.4 * smoothstep(-0.4, 0.3, d.y);
	return col;
}

vec3 endStars(vec3 d) {
	vec3 g = d * 240.0;
	vec3 cell = floor(g);
	float h = siftHash13(cell);
	if (h < 0.9975) return vec3(0.0);
	float r = length(fract(g) - 0.5);
	float twinkle = 0.7 + 0.3 * sin(frameTimeCounter * (1.0 + siftHash13(cell + 3.1) * 3.0) + h * 40.0);
	vec3 tint = mix(vec3(0.75, 0.7, 1.0), vec3(1.0, 0.8, 1.0), siftHash13(cell + 5.0));
	return tint * smoothstep(0.45, 0.0, r) * (0.6 + pow(siftHash13(cell + 7.0), 4.0) * 3.0) * twinkle;
}

// The whole End sky in world-space direction d.
vec3 endSky(vec3 d) {
	float t = frameTimeCounter;
	vec3 H = holeDir();
	vec3 R = normalize(cross(H, vec3(0.0, 1.0, 0.0)));
	vec3 U = cross(R, H);
	float c = dot(d, H);
	float ang = acos(clamp(c, -1.0, 1.0));
	float rh = BLACK_HOLE_SIZE;

	// gravitational lensing: the background seen near the hole is pulled from further out
	vec3 away = d - H * c;
	float awayLen = length(away);
	vec3 bd = d;
	if (awayLen > 0.0001) {
		bd = normalize(d + away / awayLen * (rh * rh * 1.8 / max(ang, rh * 0.8)));
	}
	vec3 col = endBackdrop(bd) + endStars(bd);
#ifndef END_BLACK_HOLE
	return col;
#else
	if (c < 0.15) {
		return col;
	}
	vec2 p = vec2(dot(d, R), dot(d, U)) / c / tan(rh); // the hole's tangent plane, in horizon radii
	float r = ang / rh;
	float strikeSeed, strikeAge;
	float flash = 0.0;
	#ifdef END_LIGHTNING
	flash = endStrike(strikeSeed, strikeAge);
	#endif

	// a violet glow around it, brighter during a strike
	col += vec3(0.42, 0.12, 0.75) * exp(-max(r - 1.0, 0.0) * 0.55) * (0.22 + flash * 0.35);

	// the accretion disc, tilted towards us: q is the disc's own plane, squashed by the tilt
	float tilt = -0.32;
	vec2 pr = vec2(p.x * cos(tilt) - p.y * sin(tilt), p.x * sin(tilt) + p.y * cos(tilt));
	vec2 q = vec2(pr.x, pr.y / 0.2);
	float rho = length(q);
	float a = atan(q.y, q.x) + t * 0.55 / max(rho * sqrt(rho), 0.5); // inner rings orbit faster
	vec2 polar = vec2(cos(a), sin(a)) * rho;
	float streaks = siftFbm2(polar * 1.4 + vec2(rho * 2.0, 0.0)) * 0.7 + siftNoise2(vec2(rho * 9.0, a * 2.0)) * 0.3;
	float disc = smoothstep(1.35, 1.9, rho) * (1.0 - smoothstep(3.2, 6.8, rho)) * (0.35 + streaks * 1.1);
	float doppler = 1.0 + 0.65 * (q.x / max(rho, 0.001)); // the side turning towards us is brighter
	// hot and white-violet near the hole, deep purple further out; the side coming towards us is bluer, the far one redder
	vec3 hot = mix(vec3(1.0, 0.62, 0.95), vec3(0.85, 0.8, 1.0), clamp(doppler - 1.0, 0.0, 1.0));
	vec3 cool = mix(vec3(0.55, 0.1, 0.8), vec3(0.42, 0.16, 1.0), clamp(doppler - 1.0, 0.0, 1.0));
	vec3 discCol = mix(hot * 2.4, cool, smoothstep(1.6, 5.0, rho)) * disc * doppler * doppler * (1.0 + flash * 0.6);
	bool front = pr.y < 0.0;

	// the far side of the disc, lensed up and over the top of the hole as a glowing arc
	float lr = length(pr);
	float arc = exp(-pow((lr - 1.32) / 0.16, 2.0)) * smoothstep(-0.35, 0.55, pr.y / max(lr, 0.001));
	col += vec3(0.9, 0.5, 1.0) * arc * (0.9 + 0.4 * siftNoise2(vec2(atan(pr.y, pr.x) * 4.0 + t * 0.7, 0.0)));
	if (!front) col += discCol;

	// the event horizon swallows everything behind it; the photon ring burns at its edge
	if (r < 1.0) col = vec3(0.0);
	col += vec3(0.95, 0.65, 1.0) * exp(-pow((r - 1.03) / 0.035, 2.0)) * 2.6;
	if (front) col += discCol;

	#ifdef END_LIGHTNING
	// lightning arcing out of the disc: two bolts per strike, each with a fork
	if (flash > 0.01) {
		vec3 bc = vec3(0.0);
		for (int i = 0; i < 2; i++) {
			float s = strikeSeed * 3.1 + float(i) * 11.7;
			float th = siftHash11(s) * 6.2831853;
			vec2 from = vec2(cos(th), sin(th)) * 1.25;
			float th2 = th + (siftHash11(s + 1.0) - 0.5) * 0.9;
			vec2 to = vec2(cos(th2), sin(th2)) * (4.5 + siftHash11(s + 2.0) * 5.0);
			vec2 b1 = bolt(p, from, to, s, 0.05);
			vec2 mid = mix(from, to, 0.45 + siftHash11(s + 3.0) * 0.2);
			float th3 = th2 + (siftHash11(s + 4.0) > 0.5 ? 0.6 : -0.6);
			vec2 b2 = bolt(p, mid, mid + vec2(cos(th3), sin(th3)) * (1.5 + siftHash11(s + 5.0) * 2.5), s + 0.5, 0.035);
			bc += vec3(0.92, 0.82, 1.0) * (b1.x + b2.x * 0.8) * 3.5 + vec3(0.6, 0.25, 1.0) * (b1.y + b2.y * 0.7) * 0.9;
		}
		col += bc * min(flash, 1.2);
	}
	col += vec3(0.3, 0.12, 0.55) * flash * 0.25;
	#endif
	return col;
#endif
}

// A soft, faint aurora for the Sift: teal-to-pink veils drifting in the upper sky, strongest at the Endure tide.
vec3 siftVeil(vec3 d, float strength) {
	if (d.y < 0.02 || strength <= 0.0) return vec3(0.0);
	float t = frameTimeCounter;
	vec2 uv = d.xz / (d.y + 0.18) * 1.3;
	float n = siftFbm2(uv * 0.55 + vec2(t * 0.012, -t * 0.008));
	float band = sin(uv.x * 0.8 + uv.y * 0.35 + n * 5.5 + t * 0.04);
	float veil = exp(-abs(band) * 4.5) * smoothstep(0.03, 0.28, d.y) * (1.0 - smoothstep(0.55, 0.95, d.y));
	float flicker = 0.65 + 0.35 * siftNoise2(vec2(uv.x * 2.5 + t * 0.35, uv.y * 0.6));
	vec3 col = mix(vec3(0.25, 1.0, 0.85), vec3(1.0, 0.45, 0.9), smoothstep(-0.8, 0.8, sin(uv.y * 0.45 + n * 3.0)));
	return col * veil * flicker * strength;
}
