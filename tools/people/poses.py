"""Pozy z miejsc postoju: siedzenie, patrzenie w telefon, rozmowa i jazda na rowerze.
Osie jak w motion.py: X w lewo od postaci, Y do tyłu, Z w górę. Ręce i nogi celują w punkt (reach)."""
import math
import bpy
from mathutils import Quaternion, Vector
from motion import SIDES, set_pose, spin

SEAT = .455  # wysokość ławki nad ziemią (metry)
CRANK = .17  # długość korby roweru
AXIS = .285  # wysokość osi korby
SADDLE_BACK = .2  # o tyle siodełko jest za osią korby
GRIPS = (.27, -.36, 1.03)  # chwyty kierownicy: w bok, do przodu od osi korby, wysokość


def point(rig, bone):
    return rig.data.bones[bone].head_local.copy()


def aim(rig, bone, tip, way):
    """Obrót kości, żeby odcinek od niej do kości tip pokazywał kierunek way."""
    return (point(rig, tip) - point(rig, bone)).rotation_difference(way)


def reach(rig, turns, names, goal, knee, start=None):
    """Zgina rękę albo nogę tak, żeby koniec dotknął goal. knee = w którą stronę wychodzi łokieć albo kolano."""
    upper, lower, end = names
    root = start or point(rig, upper)
    a, b = (point(rig, lower) - point(rig, upper)).length, (point(rig, end) - point(rig, lower)).length
    way = Vector(goal) - root
    far = min(way.length, (a + b) * .995)
    way.normalize()
    side = Vector(knee) - way * way.dot(Vector(knee))
    along = (a * a - b * b + far * far) / (2 * far)
    joint = root + way * along + side.normalized() * math.sqrt(max(0, a * a - along * along))
    turns[upper] = aim(rig, upper, lower, joint - root)
    turns[lower] = aim(rig, lower, end, root + way * far - joint)
    return root + way * far - joint


def arm(rig, turns, s, goal, elbow, roll):
    """Ręka do punktu względem barku po pochyleniu tułowia. roll = obrót dłoni wokół przedramienia (plus: wierzchem do góry, minus: wnętrzem)."""
    side = 1 if s == 'l' else -1
    set_pose(rig, turns)
    bpy.context.view_layer.update()
    shoulder = rig.pose.bones['upperarm_' + s].head.copy()
    way = reach(rig, turns, [n + s for n in ('upperarm_', 'lowerarm_', 'hand_')], goal, elbow, shoulder).normalized()
    turns['hand_' + s] = spin(way, roll * side) @ turns['lowerarm_' + s]
    turns['lowerarm_' + s] = spin(way, roll * side * .5) @ turns['lowerarm_' + s]


def torso(turns, lean, bow, twist=0, look=0):
    """Pochylenie tułowia i głowy w stopniach (plus = do przodu)."""
    turns['spine_01'] = spin((1, 0, 0), lean * .5)
    turns['spine_02'] = spin((0, 0, 1), twist * .5) @ spin((1, 0, 0), lean * .8)
    turns['spine_03'] = spin((0, 0, 1), twist) @ spin((1, 0, 0), lean)
    turns['neck_01'] = spin((0, 0, 1), twist + look * .4) @ spin((1, 0, 0), lean * .5 + bow * .5)
    turns['head'] = spin((0, 0, 1), twist + look) @ spin((1, 0, 0), bow)


def standing(turns, sway):
    turns['pelvis'] = spin((0, 1, 0), 1.6 * sway)
    for s in SIDES:
        turns['thigh_' + s] = turns['calf_' + s] = spin((0, 1, 0), -1.4 * sway)
        turns['foot_' + s] = turns['ball_' + s] = Quaternion()


def sit_drop(rig):
    """O ile obniża się miednica, żeby pośladki leżały na ławce."""
    return Vector((0, 0, SEAT + .10 - point(rig, 'thigh_l').z))


def sit_pose(rig, d):
    drop = sit_drop(rig)
    thigh = (point(rig, 'calf_l') - point(rig, 'thigh_l')).length

    def pose(t, _):
        breath, turn = math.sin(math.tau * 2 * t), math.sin(math.tau * t)
        turns = {'pelvis': spin((1, 0, 0), -6)}
        torso(turns, 2 + d['lean'] - breath * .7, 4 + 3 * turn, look=22 * math.sin(math.tau * t + .6))
        for s, side in zip(SIDES, (1, -1)):
            hip = point(rig, 'thigh_' + s)
            foot = Vector((side * .13, hip.y - thigh + .05 + .05 * side, point(rig, 'foot_' + s).z)) - drop
            reach(rig, turns, [n + s for n in ('thigh_', 'calf_', 'foot_')], foot, (side * .12, -1, .4))
            turns['foot_' + s] = turns['ball_' + s] = spin((0, 0, 1), 7 * side)
            arm(rig, turns, s, hip + Vector((side * .01, -thigh * .62, .10)), (side * .7, .6, -.4), 75)
        return turns
    return pose


def phone_pose(rig, d):
    tall = point(rig, 'upperarm_l').z

    def pose(t, _):
        breath, sway = math.sin(math.tau * 2 * t), math.sin(math.tau * t)
        turns = {}
        standing(turns, .8 + .5 * sway)
        torso(turns, 3 + d['lean'] - breath * .5, 27 + 2 * sway, twist=-3, look=-4)
        arm(rig, turns, 'r', (-.05, -.29, tall - .13 + .004 * breath), (-.6, .3, -1), -62)
        scroll = max(0, math.sin(math.tau * 6 * t)) * .02
        if d.get('both'):
            arm(rig, turns, 'l', (.035, -.28 - scroll, tall - .145), (.6, .3, -1), -45)
        else:
            turns['upperarm_l'], turns['lowerarm_l'], turns['hand_l'] = (spin((1, 0, 0), a) for a in (3, -8, -6))
        return turns
    return pose


def talk_pose(rig, d):
    tall = point(rig, 'upperarm_l').z

    def pose(t, _):
        sway = math.sin(math.tau * t)
        speak = max(0, math.sin(math.tau * t + .4)) ** .5  # przez pół cyklu mówi, potem słucha i kiwa głową
        nod = (1 - speak) * max(0, math.sin(math.tau * 4 * t)) * 7
        turns = {}
        standing(turns, sway)
        torso(turns, 1 + d['lean'] + 2 * speak, 2 + nod, twist=4 * sway, look=4 * math.sin(math.tau * 2 * t))
        wave = math.sin(math.tau * 5 * t) * speak
        low, high = Vector((-.24, -.12, tall - .54)), Vector((-.24 - .05 * wave, -.36, tall - .26 + .06 * wave))
        arm(rig, turns, 'r', low.lerp(high, speak), (-.7, .6, -.7), -30 * speak)
        low, high = Vector((.25, -.10, tall - .55)), Vector((.22, -.30, tall - .34 - .04 * wave))
        arm(rig, turns, 'l', low.lerp(high, speak * .8), (.7, .6, -.7), -25 * speak)
        return turns
    return pose


def bike_lift(rig):
    """Przesunięcie miednicy na siodełko, na którym noga na dolnym pedale jest prawie prosta."""
    a, b = (point(rig, 'calf_l') - point(rig, 'thigh_l')).length, (point(rig, 'foot_l') - point(rig, 'calf_l')).length
    low = AXIS - CRANK + .10
    hip = low + math.sqrt(((a + b) * .965) ** 2 - (SADDLE_BACK - .10) ** 2)
    return Vector((0, SADDLE_BACK - point(rig, 'thigh_l').y, hip - point(rig, 'thigh_l').z))


def bike_pose(rig, d):
    lift = bike_lift(rig)

    def pose(t, _):
        turns = {'pelvis': spin((1, 0, 0), 10) @ spin((0, 1, 0), 1.6 * math.sin(math.tau * t))}
        torso(turns, 20, 4)
        for s, side, start in zip(SIDES, (1, -1), (0, .5)):
            a = math.tau * (t + start)  # 0 = pedał na górze, dalej idzie do przodu
            tip = 14 + 10 * math.sin(a + .6)
            ankle = Vector((side * .115, -math.sin(a) * CRANK + .10, AXIS + math.cos(a) * CRANK + .085 + .10 * math.sin(math.radians(tip)))) - lift
            reach(rig, turns, [n + s for n in ('thigh_', 'calf_', 'foot_')], ankle, (side * .08, -1, .3))
            turns['foot_' + s] = turns['ball_' + s] = spin((1, 0, 0), tip)
            arm(rig, turns, s, Vector((side * GRIPS[0], GRIPS[1] + .07, GRIPS[2] + .03)) - lift, (side * .6, .5, -1), 70)
        return turns
    return pose
