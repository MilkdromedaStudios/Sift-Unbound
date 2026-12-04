// Sifter's Originals: options. Iris reads the comments in [brackets] as the choices on the options screen.

// ---- shadows
#define SHADOWS // Sun, moon and tide shadows
const int shadowMapResolution = 2048; // [512 1024 2048 3072 4096]
const float shadowDistance = 112.0; // [48.0 64.0 80.0 112.0 160.0 224.0]
const float shadowDistanceRenderMul = 1.0; // only draw shadow casters within the shadow distance (big fps saving)
#define SHADOW_SAMPLES 2 // [1 2 3 4]
#define SHADOW_STRENGTH 0.9 // [0.4 0.5 0.6 0.75 0.9 1.0]
const float sunPathRotation = -25.0; // [-40.0 -30.0 -25.0 -15.0 0.0 15.0 25.0]

// ---- lighting
#define SIFT_TIDE_LIGHT // In the Sift, the light follows the Flow, Endure and Thrive tides
#define BLOCKLIGHT_WARMTH 1.0 // [0.0 0.5 1.0 1.5]
#define WATER_SHINE // Sun glints on water and ichor
#define SKY_LIGHTING // Surfaces facing the sky pick up its colour; undersides get warm bounced light
#define EMISSIVE_GLOW 1.0 // [0.0 0.5 1.0 1.5 2.0]
#define SSAO // Ambient occlusion: soft contact shadows in corners, under overhangs and around mobs
#define SSAO_STRENGTH 0.6 // [0.3 0.45 0.6 0.8 1.0]
#define WET_SURFACES // In rain, open ground darkens and gathers puddles that mirror the sky

// ---- water
#define WATER_WAVES // Gentle ripples on water and ichor (the surface stays flat, so blocks never overlap)
#define WAVE_HEIGHT 1.0 // [0.25 0.5 0.75 1.0 1.5 2.0]
#define WATER_REFLECTIONS // Water and ichor mirror the world and the sky around them
#define REFLECTION_STEPS 16 // [12 16 24 32 48]
#define WATER_REFRACTION // What lies under the surface wobbles with the waves
#define WATER_FOG // Shallows are clear, deep water fades to blue (ichor to violet-teal)
#define WATER_CAUSTICS // Rippling light on the bottom of shallow water
#define UNDERWATER_WOBBLE // The view sways gently while you swim
#define UNDERWATER_REALISM // Under water and ichor: light fades by real distance, colours sink to blue (or violet-teal)
#define UNDERWATER_SHAFTS // Ray-marched shafts of sunlight slanting down through the water
#define UNDERWATER_PARTICLES // Drifting specks in water, glowing souls in ichor
#define UNDERWATER_CLARITY 1.0 // [0.5 0.75 1.0 1.5 2.0]

// ---- skies
#define END_BLACK_HOLE // A giant purple black hole in the End's sky
#define BLACK_HOLE_SIZE 0.2 // [0.11 0.15 0.2 0.26 0.32]
#define END_LIGHTNING // Violet lightning cracks out of the black hole and lights up the End
#define LIGHTNING_INTERVAL 5.0 // [2.0 3.0 5.0 8.0 12.0]
#define SIFT_VEIL 0.6 // [0.0 0.3 0.6 1.0]
#define GODRAYS // Shafts of light from the sun and moon
#define GODRAY_STRENGTH 1.0 // [0.5 1.0 1.5 2.0]

// ---- world
#define WAVING_PLANTS // Grass, flowers and leaves sway in the wind
#define WAVING_SPEED 1.0 // [0.5 1.0 1.5 2.0]
#define CLOUD_SHADING // Blocky clouds with sunlit tops and shaded sides
#define CLOUD_OPACITY 0.85 // [0.5 0.65 0.75 0.85 1.0]

// ---- post
#define EXPOSURE 1.0 // [0.7 0.85 1.0 1.15 1.3]
#define NIGHT_EYE // In the dark, colours fade and shift towards blue, as your eyes do at night
#define AUTO_EXPOSURE // Eyes adjust: caves and interiors brighten a little, bright days settle
#define CONTRAST 1.1 // [0.9 1.0 1.05 1.1 1.15 1.2 1.3]
#define VIBRANCE 1.25 // [0.8 1.0 1.15 1.25 1.3 1.5 1.7 2.0]
#define BLOOM 0.6 // [0.0 0.2 0.4 0.6 0.8 1.0]
#define SHARPEN 0.4 // [0.0 0.2 0.4 0.6 0.8 1.0]
#define VIGNETTE 0.25 // [0.0 0.15 0.25 0.4]
#define FOG_DENSITY 1.0 // [0.0 0.5 1.0 1.5 2.0]
