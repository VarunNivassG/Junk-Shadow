export type Point = { x: number; y: number };
export type Point3 = { x: number; y: number; z: number };
export type Ring = readonly Point[];
/** One solid piece. The first ring is the outline; further rings are holes (even-odd). */
export type Component = readonly Ring[];

export type ObjectId =
  | 'fork' | 'boot' | 'teapot' | 'comb' | 'wrench' | 'key'
  | 'spoon' | 'whisk' | 'mug' | 'umbrella' | 'scissors' | 'hammer';

export type Detail = { points: Ring; width: number; color: string };

export type JunkObject = {
  id: ObjectId;
  name: string;
  color: string;
  shade: string;
  /** How thick the solid is (local units, centred on its mid-plane). */
  thickness: number;
  components: readonly Component[];
  details: readonly Detail[];
};

/**
 * (x, y) is where the object's centre casts its shadow on the wall; depth is how far it is
 * from the wall toward the lamp. rotation (roll), pitch and yaw are whole degrees, 0..359:
 * roll spins it in its own plane, pitch tips it toward or away from you, yaw turns it about
 * the vertical axis (yaw 180 shows its back, which flips the shadow). See projection.ts.
 */
export type Transform = {
  x: number;
  y: number;
  rotation: number;
  pitch: number;
  yaw: number;
  depth: number;
};

export type Placement = Transform & { id: ObjectId };

export type Mask = { size: number; data: Uint8Array };
