// Everyday traffic: Blender-built city vehicles in ordinary colours. Only
// the ones a track needs are loaded.

import { TRAFFIC_IDS } from './shellModels.js';
import { makeVehicle } from './vehicles.js';

const paint = (body, accent, stripe = accent) => ({ body, accent, stripe, rim: '#c9d3de' });

const TRAFFIC_PAINT = {
  pippin: paint('#3a86ff', '#ffffff'),
  breadbox: paint('#f4f1e8', '#2ec4b6'),
  cabbie: paint('#ffbe0b', '#1b1f3b'),
  'harrier-brake': paint('#7a5cc9', '#d8c48a'),
  milkround: paint('#fb5607', '#ffffff'),
  squirt: paint('#06d6a0', '#ffffff'),
};

export const TRAFFIC_VEHICLES = TRAFFIC_IDS.map((id) => makeVehicle(id, TRAFFIC_PAINT[id]));
