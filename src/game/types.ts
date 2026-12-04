export type Cone = { id: number; x: number; y: number; hit?: boolean; grazed?: boolean };

export type Phase = "ready" | "run" | "dead";

export type Sim = {
  x: number;
  y: number;
  yaw: number;
  speed: number;
  distance: number;
  near: number;
  score: number;
  alive: boolean;
  cones: Cone[];
  spawnAt: number;
  shake: number;
  flash: string;
  flashT: number;
  best: number;
};

export type Input = {
  throttle: number;
  steer: number;
};

declare global {
  interface Window {
    __controlsTest?: {
      getYaw: () => number;
      getSpeed: () => number;
      setKeys?: (codes: string[]) => void;
    };
  }
}
