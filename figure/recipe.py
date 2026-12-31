M='macrodetails/'
# The muscle strokes in sculpt.py are drawn on this figure and carried to every other body from it.
DRAWN={
 M+'caucasian-male-young':1.0,
 M+'universal-male-young-maxmuscle-averageweight':1.0,
 M+'height/male-young-maxmuscle-averageweight-maxheight':0.2,
 M+'proportions/male-young-maxmuscle-averageweight-idealproportions':1.0,
 # heroic build: wide shoulders, deep chest, tight waist
 'torso/torso-vshape-incr':0.15,'torso/torso-muscle-pectoral-incr':0.55,'torso/torso-muscle-dorsi-incr':0.35,
 'torso/torso-scale-depth-incr':0.2,'measure/measure-shoulder-dist-incr':0.0,'measure/measure-waist-circ-decr':0.1,
 'stomach/stomach-tone-incr':0.8,'pelvis/pelvis-tone-incr':0.6,'buttocks/buttocks-volume-decr':0.1,
 'measure/measure-neck-circ-incr':0.35,'neck/neck-back-scale-depth-incr':0.3,
 'LR/armslegs/upperarm-shoulder-muscle-incr':0.45,'LR/armslegs/upperarm-muscle-incr':0.6,'LR/armslegs/lowerarm-muscle-incr':0.7,
 'LR/armslegs/upperleg-muscle-incr':0.75,'LR/armslegs/lowerleg-muscle-incr':0.6,
 'LR/armslegs/hand-fingers-distance-decr':0.75,'LR/armslegs/hand-scale-incr':0.15,
 'head/head-square':0.2,'chin/chin-prominent-incr':0.3,'chin/chin-width-incr':0.25,'chin/chin-bones-incr':0.3,
}
A='LR/armslegs/'
# The figure itself: a forearm clearly shorter than the upper arm, a shorter and sturdier hand, a clean jaw corner.
RECIPE={**DRAWN,
 'measure/measure-lowerarm-length-decr':0.55,'measure/measure-upperarm-length-incr':0.15,
 A+'hand-scale-incr':0.0,A+'hand-fingers-length-decr':0.45,A+'hand-fingers-diameter-incr':0.45,A+'hand-fingers-distance-decr':1.0,
 'measure/measure-wrist-circ-incr':0.35,A+'lowerarm-fat-incr':0.1,
 'chin/chin-bones-incr':0.0,
}
HEIGHT=1.90          # metres
HEAD=0.95            # head scale, about 8 heads tall
