"""Client-side effects the scripts use: tinted dust particles (Java's DustParticleOptions) and the Sift's fogs."""
import os
from common import RP, NS, write_json


def _billboard(size, frames=8, base=56):
    return {
        'size': [size, size],
        'facing_camera_mode': 'rotate_xyz',
        'uv': {'texture_width': 128, 'texture_height': 128,
               'flipbook': {'base_UV': [base, 0], 'size_UV': [8, 8], 'step_UV': [-8, 0], 'frames_per_second': 8,
                            'max_frame': frames, 'stretch_to_lifetime': True}},
    }


def _particle(ident, comps):
    return {'format_version': '1.10.0', 'particle_effect': {
        'description': {'identifier': f'{NS}:{ident}',
                        'basic_render_parameters': {'material': 'particles_alpha', 'texture': 'textures/particle/particles'}},
        'components': comps}}


def particles():
    d = os.path.join(RP, 'particles')
    os.makedirs(d, exist_ok=True)
    tint = {'color': ['v.color.r', 'v.color.g', 'v.color.b', 1.0]}
    once = {'minecraft:emitter_rate_instant': {'num_particles': 1}, 'minecraft:emitter_lifetime_once': {'active_time': 0}}
    # coloured dust; v.still = 1 keeps it in place (beams, rings and afterimages)
    write_json(os.path.join(d, 'dust.json'), _particle('dust', {
        **once,
        'minecraft:emitter_shape_point': {'direction': ['math.random(-1, 1)', 'math.random(-0.2, 1)', 'math.random(-1, 1)']},
        'minecraft:particle_lifetime_expression': {'max_lifetime': 'math.random(0.5, 1.1)'},
        'minecraft:particle_initial_speed': '0.5 * (1 - v.still)',
        'minecraft:particle_motion_dynamic': {'linear_drag_coefficient': 3, 'linear_acceleration': [0, '0.2 * (1 - v.still)', 0]},
        'minecraft:particle_appearance_billboard': _billboard('0.12 * (1 - v.particle_age / v.particle_lifetime * 0.6)'),
        'minecraft:particle_appearance_tinting': tint,
        'minecraft:particle_appearance_lighting': {},
    }))
    # a sticky drop that falls (pollen goo, honey)
    write_json(os.path.join(d, 'drip.json'), _particle('drip', {
        **once,
        'minecraft:emitter_shape_point': {},
        'minecraft:particle_lifetime_expression': {'max_lifetime': 1.5},
        'minecraft:particle_motion_dynamic': {'linear_acceleration': [0, -6, 0], 'linear_drag_coefficient': 1},
        'minecraft:particle_motion_collision': {'collision_radius': 0.05, 'expire_on_contact': True},
        'minecraft:particle_appearance_billboard': {'size': [0.06, 0.06], 'facing_camera_mode': 'rotate_xyz',
                                                    'uv': {'texture_width': 128, 'texture_height': 128, 'uv': [8, 64], 'uv_size': [8, 8]}},
        'minecraft:particle_appearance_tinting': tint,
        'minecraft:particle_appearance_lighting': {},
    }))


FOGS = {
    # Java: SiftDimensionEffects / tide colours
    'flow': ('#8fe9df', 0.75),
    'endure': ('#243a6e', 0.55),
    'thrive': ('#ffbd98', 0.8),
}


def fogs():
    d = os.path.join(RP, 'fogs')
    os.makedirs(d, exist_ok=True)
    for name, (colour, start) in FOGS.items():
        write_json(os.path.join(d, f'{name}.json'), {'format_version': '1.16.100', 'minecraft:fog_settings': {
            'description': {'identifier': f'{NS}:{name}'},
            'distance': {
                'air': {'fog_start': start, 'fog_end': 1.0, 'fog_color': colour, 'render_distance_type': 'render'},
                'weather': {'fog_start': start * 0.5, 'fog_end': 0.8, 'fog_color': colour, 'render_distance_type': 'render'},
                'water': {'fog_start': 0, 'fog_end': 24, 'fog_color': '#2fa7b4', 'render_distance_type': 'fixed'},
            }}})
    # head in ichor: the Java fluid's fog colour, thick
    write_json(os.path.join(d, 'ichor.json'), {'format_version': '1.16.100', 'minecraft:fog_settings': {
        'description': {'identifier': f'{NS}:ichor'},
        'distance': {'air': {'fog_start': 0, 'fog_end': 6, 'fog_color': '#2fa7b4', 'render_distance_type': 'fixed'},
                     'weather': {'fog_start': 0, 'fog_end': 6, 'fog_color': '#2fa7b4', 'render_distance_type': 'fixed'}}}})


LANG = {
    'sift_unbound.adv.task': '§aAdvancement Made! §f%s',
    'sift_unbound.adv.goal': '§bGoal Reached! §f%s',
    'sift_unbound.adv.challenge': '§dChallenge Complete! §f%s',
    'sift_unbound.adv.hint': '§7Open your Sift Journal with /sift journal',
    'sift_unbound.journal.title': 'Sift Journal',
    'sift_unbound.journal.progress': 'Advancements: %s of %s',
    'sift_unbound.journal.locked': '§8???',
    'sift_unbound.journal.back': 'Back',
    'sift_unbound.journal.close': 'Close',
    'sift_unbound.journal.done': '§2Done',
    'sift_unbound.journal.todo': '§8Not yet',
    'sift_unbound.cmd.sift': 'The Sift Unbound: credits, tide or journal',
    'sift_unbound.soulsick.hud': '§3Soulsick §7(%s s)',
    'sift_unbound.golem.charge': 'Echo Golem charge: %s%%',
    'action.interact.sift_unbound.hum': 'Hum',
    'action.interact.sift_unbound.listen': 'Listen',
    'action.interact.sift_unbound.bucket': 'Scoop',
}


def write():
    particles()
    fogs()
    return LANG
