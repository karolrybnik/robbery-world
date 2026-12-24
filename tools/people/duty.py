"""Ruchy służb: strażak z prądownicą, ratownik na kolanie przy rannym i niesienie noszy.
Osie i funkcje jak w poses.py."""
import math
from mathutils import Quaternion, Vector
from motion import SIDES, spin, walk_pose
from poses import arm, point, reach, torso


def hose_pose(rig, d):
    """Rozkrok, lewa noga z przodu, prądownica trzymana oburącz przed biodrem."""
    hip, foot = point(rig, 'thigh_l').z, point(rig, 'foot_l').z

    def pose(t, _):
        shake, sway = math.sin(math.tau * 6 * t), math.sin(math.tau * t)
        turns = {'pelvis': spin((0, 0, 1), -12)}
        torso(turns, 9 + .5 * shake, 4, twist=-8 + 3 * sway, look=6)
        for s, side, ahead in zip(SIDES, (1, -1), (-.27, .24)):
            goal = Vector((side * .16, point(rig, 'foot_' + s).y + ahead, foot + .075))
            reach(rig, turns, [n + s for n in ('thigh_', 'calf_', 'foot_')], goal, (side * .15, -1, .1))
            turns['foot_' + s] = turns['ball_' + s] = spin((0, 0, 1), 12 * side)
        arm(rig, turns, 'r', (-.13, -.20, hip + .13 + .004 * shake), (-.8, .8, -.4), 20)
        arm(rig, turns, 'l', (.02, -.50, hip + .21 + .004 * shake), (.8, .1, -.9), -20)
        return turns
    return pose


def kneel_drop(rig):
    """O ile obniża się miednica, gdy prawe kolano leży na ziemi."""
    thigh = (point(rig, 'calf_l') - point(rig, 'thigh_l')).length
    return Vector((0, 0, thigh * .93 + .06 - point(rig, 'thigh_l').z))


def kneel_pose(rig, d):
    drop = kneel_drop(rig)

    def pose(t, _):
        press, turn = math.sin(math.tau * 5 * t), math.sin(math.tau * t)
        turns = {'pelvis': spin((1, 0, 0), 9)}
        torso(turns, 27 + 1.6 * press, 38 + 5 * turn, twist=4 * turn, look=5 * turn)
        back = Vector((-.12, point(rig, 'thigh_r').y + .36, .09)) - drop  # prawe kolano na ziemi, stopa z tyłu
        reach(rig, turns, ['thigh_r', 'calf_r', 'foot_r'], back, (0, -1, -1.2))
        turns['foot_r'], turns['ball_r'] = spin((1, 0, 0), 62), spin((1, 0, 0), 12)
        front = Vector((.17, point(rig, 'thigh_l').y - .36, point(rig, 'foot_l').z)) - drop
        reach(rig, turns, ['thigh_l', 'calf_l', 'foot_l'], front, (.25, -1, .8))
        turns['foot_l'] = turns['ball_l'] = spin((0, 0, 1), 8)
        for s, side in zip(SIDES, (1, -1)):
            hand = Vector((side * .07 + .02 * turn, -.56, .27 + .022 * press + .03 * side * turn)) - drop
            arm(rig, turns, s, hand, (side * .8, .5, .1), 35)
        return turns
    return pose


def carry_pose(rig, d):
    """Zwykły chód, ale ręce trzymają uchwyty noszy przy udach."""
    calm = dict(d, arms=.15, stride=d['stride'] * .82)

    def pose(t, _):
        turns = walk_pose(t, calm)
        for s, side in zip(SIDES, (1, -1)):
            turns['upperarm_' + s] = spin((0, 1, 0), -7 * side) @ spin((1, 0, 0), -3)
            turns['lowerarm_' + s] = turns['hand_' + s] = spin((0, 1, 0), -4 * side) @ spin((1, 0, 0), -7)
        return turns
    return pose
