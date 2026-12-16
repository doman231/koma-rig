/** Additive pose offsets for the always-on idle sway (angles in degrees, gaze in [-1..1]). */
export interface OrganicIdlePose {
  angleX: number;
  angleY: number;
  angleZ: number;
  bodyAngleX: number;
  bodyAngleZ: number;
  eyeBallX: number;
  eyeBallY: number;
}

/**
 * Continuous multi-harmonic organic idle life so the avatar gently breathes,
 * shifts weight, and glances softly even between expression/motion combos.
 */
export function evaluateOrganicIdle(nowSec: number): OrganicIdlePose {
  return {
    angleX: 5.2 * Math.sin(nowSec * 0.43) + 2.4 * Math.sin(nowSec * 0.91 + 1.2),
    angleY: 2.8 * Math.sin(nowSec * 0.67 + 0.4) + 1.3 * Math.cos(nowSec * 1.15),
    angleZ: 4.2 * Math.sin(nowSec * 0.37 + 0.9) + 1.6 * Math.sin(nowSec * 0.83 + 2.1),
    bodyAngleX: 2.3 * Math.sin(nowSec * 0.39 + 0.3),
    bodyAngleZ: 1.7 * Math.sin(nowSec * 0.35 + 1.4),
    eyeBallX: 0.28 * Math.sin(nowSec * 0.53 + 0.7) + 0.12 * Math.sin(nowSec * 1.27),
    eyeBallY: 0.14 * Math.sin(nowSec * 0.47 + 1.9),
  };
}
