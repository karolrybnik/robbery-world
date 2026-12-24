"""Naturalna postawa i animacje: chód z kątów stawów człowieka oraz spokojne stanie.
Obroty podajemy w osiach świata: X w lewo od postaci, Y do tyłu, Z w górę. Przód postaci to -Y."""
import math
import bpy
from mathutils import Matrix, Quaternion, Vector

SIDES = ('l', 'r')
FPS = 30
# Kąty w stopniach co 10% cyklu, od postawienia pięty: biodro i kolano zgięte = plus, stopa w górę = plus.
HIP = [27, 24, 16, 6, -4, -11, -6, 11, 24, 29]
KNEE = [4, 15, 17, 10, 6, 10, 34, 60, 55, 22]
ANKLE = [2, -4, 4, 8, 11, 5, -15, -11, 0, 3]
TOES = [6, 0, 0, 0, 6, 22, 14, 0, 4, 10]


def spin(axis, degrees):
    return Quaternion(axis, math.radians(degrees))


def curve(values, t):
    """Gładka krzywa zamknięta (Catmull-Rom) przez punkty co 10% cyklu."""
    n = len(values)
    x = (t % 1) * n
    i, f = int(x), x % 1
    a, b, c, d = (values[(i + k) % n] for k in (-1, 0, 1, 2))
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3)


def set_pose(rig, turns, lift=Vector()):
    """turns: nazwa kości → obrót względem spoczynku w osiach świata. Reszta idzie za rodzicem."""
    total = {}
    for bone in rig.data.bones:  # rodzice są zawsze przed dziećmi
        parent = total.get(bone.parent.name) if bone.parent else Quaternion()
        total[bone.name] = turns.get(bone.name, parent)
        rest = bone.matrix_local.to_quaternion()
        pose = rig.pose.bones[bone.name]
        pose.rotation_mode = 'QUATERNION'
        pose.rotation_quaternion = rest.inverted() @ (parent.inverted() @ total[bone.name]) @ rest
        pose.location = rest.inverted() @ lift if bone.name == 'pelvis' else Vector()


def relaxed(rig):
    """Z pozy A: ręce wzdłuż ciała, palce lekko zgięte, stopy pod biodrami."""
    bones, turns = rig.data.bones, {}
    way = lambda name: (bones[name].tail_local - bones[name].head_local).normalized()
    for s, side in zip(SIDES, (1, -1)):
        turns['clavicle_' + s] = spin((0, 1, 0), 9 * side)
        aim = {'upperarm_': (.13 * side, .03, -1), 'lowerarm_': (.05 * side, -.20, -1), 'hand_': (.0, -.16, -1),
               'thigh_': (-.02 * side, 0, -1), 'calf_': (-.005 * side, .03, -1)}
        for part, target in aim.items():
            turns[part + s] = way(part + s).rotation_difference(Vector(target).normalized())
        arm = bones['lowerarm_' + s]
        hand = bones['hand_' + s]
        real = (bones['middle_01_' + s].head_local - hand.head_local).normalized()
        turns['hand_' + s] = real.rotation_difference(Vector((-.02 * side, -.12, -1)).normalized())
        # Dłoń wierzchem na zewnątrz: kciuk ma być z przodu.
        across = turns['hand_' + s] @ (bones['index_01_' + s].head_local - bones['pinky_01_' + s].head_local)
        flat = Vector((across.x, across.y, 0)).normalized()
        twist = flat.rotation_difference(Vector((-.12 * side, -1, 0)).normalized())
        turns['hand_' + s] = twist @ turns['hand_' + s]
        half = Quaternion().slerp(twist, .55)
        turns['lowerarm_' + s] = half @ turns['lowerarm_' + s]
        for finger, more in (('index', 1), ('middle', 1.15), ('ring', 1.25), ('pinky', 1.3)):
            axis = way(f'{finger}_01_{s}').cross(way(f'{finger}_03_{s}')).normalized()
            angle = 0
            for joint, bend in (('01', 22), ('02', 36), ('03', 24)):
                angle += bend * more
                turns[f'{finger}_{joint}_{s}'] = turns['hand_' + s] @ spin(axis, angle)
        turns['foot_' + s] = turns['ball_' + s] = spin((0, 0, 1), 4 * side)
    return turns


def walk_pose(t, d):
    """Poza chodu dla fazy t (0-1). d: szerokość ruchów danej osoby."""
    turns = {}
    phase = {'l': t, 'r': t + .5}
    swing = math.cos(math.tau * t)  # +1: lewa noga z przodu
    turns['pelvis'] = spin((0, 0, 1), -4 * d['sway'] * swing) @ spin((0, 1, 0), 2.6 * d['sway'] * math.sin(math.tau * t + .5)) @ spin((1, 0, 0), 2)
    turns['spine_01'] = spin((1, 0, 0), d['lean'])
    turns['spine_02'] = spin((0, 0, 1), 2 * swing) @ spin((1, 0, 0), d['lean'] * 1.2)
    turns['spine_03'] = spin((0, 0, 1), 5 * swing * d['arms']) @ spin((1, 0, 0), d['lean'] * 1.4)
    turns['neck_01'] = spin((1, 0, 0), d['lean'] * .8)
    turns['head'] = spin((1, 0, 0), d['lean'] * .3 + .8 * math.sin(2 * math.tau * t))
    for s, side in zip(SIDES, (1, -1)):
        p = phase[s]
        hip, knee, ankle, toes = (curve(k, p) * d['stride'] for k in (HIP, KNEE, ANKLE, TOES))
        turns['thigh_' + s] = spin((1, 0, 0), -hip)
        turns['calf_' + s] = spin((1, 0, 0), knee - hip)
        turns['foot_' + s] = spin((0, 0, 1), 3 * side) @ spin((1, 0, 0), knee - hip - ankle)
        turns['ball_' + s] = turns['foot_' + s] @ spin((1, 0, 0), -toes)
        # Ręka idzie przeciwnie do nogi po tej samej stronie.
        reach = -math.cos(math.tau * (p - .02)) * 19 * d['arms'] + 3
        bend = 14 + 9 * max(0, -math.cos(math.tau * (p - .06))) * d['arms']
        chest = turns['spine_03']
        turns['clavicle_' + s] = chest
        turns['upperarm_' + s] = Quaternion().slerp(chest, .5) @ spin((1, 0, 0), -reach) @ spin((0, 1, 0), -1.5 * side)
        turns['lowerarm_' + s] = spin((0, 0, 1), 6 * side) @ spin((1, 0, 0), -reach - bend)
        turns['hand_' + s] = spin((0, 0, 1), 6 * side) @ spin((1, 0, 0), -reach - bend + 3)
    return turns


def idle_pose(t, d):
    breath, shift = math.sin(math.tau * 2 * t), math.sin(math.tau * t)
    turns = {'pelvis': spin((0, 1, 0), 1.6 * shift), 'spine_01': spin((1, 0, 0), d['lean'] * .6), 'spine_03': spin((1, 0, 0), d['lean'] - .8 * breath)}
    turns['neck_01'] = spin((1, 0, 0), d['lean'] * .5)
    turns['head'] = spin((0, 0, 1), 9 * math.sin(math.tau * t + 1)) @ spin((1, 0, 0), 1.5 * math.sin(math.tau * t))
    for s, side in zip(SIDES, (1, -1)):
        turns['thigh_' + s] = turns['calf_' + s] = spin((0, 1, 0), -1.2 * shift)
        turns['foot_' + s] = turns['ball_' + s] = Quaternion()
        turns['upperarm_' + s] = spin((1, 0, 0), 1 + breath * .6)
        turns['lowerarm_' + s] = spin((1, 0, 0), -9 - breath)
        turns['hand_' + s] = spin((1, 0, 0), -7)
    return turns


def lowest(rig, soles):
    """Najniższy punkt podeszw w pozie. soles: kość → punkty pięty i palców w spoczynku."""
    low = []
    for name, points in soles.items():
        bone = rig.pose.bones[name]
        move = bone.matrix @ rig.data.bones[name].matrix_local.inverted()
        low += [(move @ Vector(p)).z for p in points]
    return min(low)


def walk_speed(rig, seconds, d):
    """Metry na sekundę: jak szybko cofa się stopa, która stoi na ziemi."""
    spots = []
    for t in (.08, .42):
        set_pose(rig, walk_pose(t, d))
        bpy.context.view_layer.update()
        spots.append(rig.pose.bones['foot_l'].head.y)
    return (spots[1] - spots[0]) / (.34 * seconds)


def animate(rig, soles, name, pose, seconds, d, lift=None):
    """Nagrywa zapętlony ruch. Miednica jest tak wysoko, żeby stopa zawsze dotykała ziemi, albo stale przesunięta o lift (siedzenie)."""
    action = bpy.data.actions.new(name)
    rig.animation_data_create().action = action
    frames = round(seconds * FPS)
    heights = []
    for f in range(0 if lift else frames):
        set_pose(rig, pose(f / frames, d))
        bpy.context.view_layer.update()
        heights.append(-lowest(rig, soles))
    # Lekkie wygładzenie wysokości usuwa szarpnięcie przy zmianie nogi podporowej.
    smooth = [sum(heights[(f + k) % frames] * w for k, w in ((-1, .25), (0, .5), (1, .25))) for f in range(len(heights))]
    for f in range(frames + 1):
        set_pose(rig, pose(f / frames, d), lift or Vector((0, 0, smooth[f % frames])))
        for bone in rig.pose.bones:
            bone.keyframe_insert('rotation_quaternion', frame=f)
            if bone.name == 'pelvis':
                bone.keyframe_insert('location', frame=f)
    return action
