// Trophies: goals that reward playing in different ways (racing, tricks,
// exploring, collecting). Each one watches a single stat; it is earned when
// the stat reaches `goal`, and pays `reward` credits once. `icon` is a name
// from ui/icons.js.

import { TRACKS } from './tracks/index.js';
import { EVENTS } from './events.js';
import { WORLD_EVENTS } from './worldEvents.js';
import { CUPS } from './championships.js';
import { WORLDS, WORLD_TRACKS } from './worlds/index.js';
import { TOKENS_PER_TRACK } from '../world/layoutFeatures.js';
import { ANIMALS } from './animals.js';

const CLASSIC_STARS = EVENTS.length * 3;
const ALL_STARS = CLASSIC_STARS + WORLD_EVENTS.length * 3;
const ALL_TOKENS = WORLD_TRACKS.length * TOKENS_PER_TRACK;

export const ACHIEVEMENTS = [
  // Racing
  { id: 'first-race', icon: 'flag', name: 'Off the Line', desc: 'Finish a race', stat: 'races', goal: 1, reward: 250 },
  { id: 'first-win', icon: 'medal', name: 'Winner!', desc: 'Win a race', stat: 'wins', goal: 1, reward: 500 },
  { id: 'wins-10', icon: 'trophy', name: 'Champion', desc: 'Win 10 races', stat: 'wins', goal: 10, reward: 2000 },
  { id: 'stars-12', icon: 'star', name: 'Star Collector', desc: 'Earn 12 race stars', stat: 'raceStars', goal: 12, reward: 1000 },
  { id: 'stars-all', icon: 'star', name: 'Superstar', desc: `Earn ${CLASSIC_STARS} race stars`, stat: 'raceStars', goal: CLASSIC_STARS, reward: 5000 },
  { id: 'stars-max', icon: 'trophy', name: 'Untouchable', desc: 'Earn every star in every world', stat: 'raceStars', goal: ALL_STARS, reward: 25000 },
  { id: 'wins-50', icon: 'trophy', name: 'Front Runner', desc: 'Win 50 races', stat: 'wins', goal: 50, reward: 8000 },
  { id: 'streak-3', icon: 'fire', name: 'On Fire', desc: 'Win 3 races in a row', stat: 'streak', goal: 3, reward: 750 },
  { id: 'streak-10', icon: 'fire', name: 'Unbeatable', desc: 'Win 10 races in a row', stat: 'streak', goal: 10, reward: 5000 },
  { id: 'rival-1', icon: 'swords', name: 'Challenger', desc: 'Beat a world’s rival', stat: 'rivals', goal: 1, reward: 1000 },
  { id: 'rival-10', icon: 'swords', name: 'Nobody Left', desc: 'Beat every world’s rival', stat: 'rivals', goal: WORLDS.length, reward: 10000 },
  { id: 'cup-1', icon: 'trophy', name: 'Silverware', desc: 'Win gold in a championship', stat: 'cupGolds', goal: 1, reward: 2000 },
  { id: 'cup-all', icon: 'trophy', name: 'Full Cabinet', desc: 'Win gold in every championship', stat: 'cupGolds', goal: CUPS.length, reward: 20000 },
  { id: 'medal-1', icon: 'medal', name: 'Specialist', desc: 'Earn a medal in a challenge', stat: 'medals', goal: 1, reward: 400 },
  { id: 'gold-15', icon: 'medal', name: 'All-Rounder', desc: 'Earn 15 gold medals', stat: 'goldMedals', goal: 15, reward: 5000 },
  { id: 'monster', icon: 'wheel', name: 'Big Wheels', desc: 'Finish a race in a monster truck', stat: 'monsterRaces', goal: 1, reward: 500 },
  { id: 'truck', icon: 'crate', name: 'Heavy Hauler', desc: 'Finish a race in a cargo truck', stat: 'truckRaces', goal: 1, reward: 500 },
  { id: 'rig', icon: 'road', name: 'Long Load', desc: 'Finish a race in a big rig with a trailer', stat: 'rigRaces', goal: 1, reward: 500 },
  { id: 'tractor', icon: 'gear', name: 'Farm Hand', desc: 'Finish a race on a tractor', stat: 'tractorRaces', goal: 1, reward: 500 },
  { id: 'bus', icon: 'user', name: 'Bus Driver', desc: 'Finish a race in a bus', stat: 'busRaces', goal: 1, reward: 500 },
  { id: 'bike', icon: 'wheel', name: 'Two Wheels', desc: 'Finish a race on a motorbike', stat: 'bikeRaces', goal: 1, reward: 500 },
  // Tricks
  { id: 'jump', icon: 'jump', name: 'Lift Off', desc: 'Jump off a ramp', stat: 'jumps', goal: 1, reward: 150 },
  { id: 'big-air', icon: 'jump', name: 'Sky High', desc: 'Stay in the air for 2 seconds', stat: 'bestAir', goal: 2, reward: 750 },
  { id: 'spin', icon: 'spin', name: 'Spinner', desc: 'Spin in the air (steer while jumping)', stat: 'spins', goal: 1, reward: 300 },
  { id: 'barrel', icon: 'spin', name: 'Barrel Roll', desc: 'Do a barrel roll on a twisted ramp', stat: 'barrels', goal: 1, reward: 500 },
  { id: 'corkscrew', icon: 'spin', name: 'Corkscrew', desc: 'Spin and barrel roll in one jump', stat: 'corkscrews', goal: 1, reward: 1000 },
  { id: 'tricks-50', icon: 'ramp', name: 'Trick Master', desc: 'Land 50 tricks', stat: 'tricks', goal: 50, reward: 2000 },
  { id: 'drift', icon: 'drift', name: 'Sideways', desc: 'Drift for 60 seconds in total', stat: 'driftTime', goal: 60, reward: 750 },
  { id: 'super', icon: 'bolt', name: 'Super Charged', desc: 'Fire Super Nitro', stat: 'supers', goal: 1, reward: 500 },
  { id: 'knock', icon: 'burst', name: 'Bumper Cars', desc: 'Smash 25 cars out of the way', stat: 'knocks', goal: 25, reward: 1000 },
  { id: 'takedown', icon: 'burst', name: 'Takedown', desc: 'Take down a rival', stat: 'takedowns', goal: 1, reward: 300 },
  { id: 'takedown-50', icon: 'burst', name: 'Wrecking Crew', desc: 'Take down 50 rivals', stat: 'takedowns', goal: 50, reward: 3000 },
  { id: 'takedown-250', icon: 'skull', name: 'Road Menace', desc: 'Take down 250 rivals', stat: 'takedowns', goal: 250, reward: 12000 },
  { id: 'land-on', icon: 'jump', name: 'Special Delivery', desc: 'Land a jump on top of another car', stat: 'landings', goal: 1, reward: 750 },
  { id: 'bounty', icon: 'target', name: 'Bounty Hunter', desc: 'Collect 5 bounties', stat: 'bounties', goal: 5, reward: 2000 },
  { id: 'drift-600', icon: 'drift', name: 'Slide Rule', desc: 'Drift for 10 minutes in total', stat: 'driftTime', goal: 600, reward: 5000 },
  { id: 'near-miss', icon: 'eye', name: 'Close Call', desc: 'Zoom past 25 cars really close', stat: 'nearMisses', goal: 25, reward: 750 },
  { id: 'smash', icon: 'fire', name: 'Cone Crusher', desc: 'Knock over 100 cones', stat: 'smashes', goal: 100, reward: 750 },
  { id: 'wreck', icon: 'crate', name: 'Wrecking Ball', desc: 'Knock over 50 things off the road', stat: 'propsSmashed', goal: 50, reward: 1000 },
  { id: 'stars', icon: 'star', name: 'Shiny!', desc: 'Grab 100 stars on the road', stat: 'starsPicked', goal: 100, reward: 750 },
  // Exploring and collecting
  { id: 'road-trip', icon: 'road', name: 'Road Trip', desc: 'Drive 25 km', stat: 'km', goal: 25, reward: 1000 },
  { id: 'animal', icon: 'heart', name: 'Animal Friend', desc: 'Find a hidden animal', stat: 'animals', goal: 1, reward: 300 },
  { id: 'zoo', icon: 'heart', name: 'Zookeeper', desc: 'Find every hidden animal', stat: 'animals', goal: ANIMALS.length, reward: 3000 },
  { id: 'island-25', icon: 'map', name: 'Island Explorer', desc: 'Uncover a quarter of the island map', stat: 'islandMap', goal: 25, reward: 1000 },
  { id: 'island-80', icon: 'map', name: 'Map Maker', desc: 'Uncover most of the island map', stat: 'islandMap', goal: 80, reward: 5000 },
  { id: 'island-flags', icon: 'flag', name: 'Flag Chaser', desc: 'Finish every flag race on the island', stat: 'islandFlags', goal: 4, reward: 3000 },
  { id: 'bigland-2', icon: 'route', name: 'Day Out', desc: 'Drive 2 km from home in Big Land', stat: 'bigLandKm', goal: 2, reward: 1000 },
  { id: 'bigland-10', icon: 'globe', name: 'Far Far Away', desc: 'Drive 10 km from home in Big Land', stat: 'bigLandKm', goal: 10, reward: 5000 },
  { id: 'layouts-10', icon: 'globe', name: 'World Tour', desc: 'Drive 10 world layouts', stat: 'layouts', goal: 10, reward: 2000 },
  { id: 'layouts-30', icon: 'globe', name: 'Been Everywhere', desc: 'Drive all 30 world layouts', stat: 'layouts', goal: WORLD_TRACKS.length, reward: 10000 },
  { id: 'token-1', icon: 'tokens', name: 'What’s This?', desc: 'Find a hidden token', stat: 'tokens', goal: 1, reward: 200 },
  { id: 'token-50', icon: 'tokens', name: 'Treasure Hunter', desc: 'Find 50 hidden tokens', stat: 'tokens', goal: 50, reward: 6000 },
  { id: 'token-all', icon: 'tokens', name: 'Every Last One', desc: 'Find every hidden token', stat: 'tokens', goal: ALL_TOKENS, reward: 25000 },
  { id: 'shortcut', icon: 'route', name: 'Local Knowledge', desc: 'Take 25 shortcuts', stat: 'shortcutRuns', goal: 25, reward: 1500 },
  { id: 'km-250', icon: 'road', name: 'Long Haul', desc: 'Drive 250 km', stat: 'km', goal: 250, reward: 8000 },
  { id: 'level-5', icon: 'user', name: 'Licensed', desc: 'Reach level 5', stat: 'level', goal: 5, reward: 1000 },
  { id: 'level-20', icon: 'user', name: 'Pro Driver', desc: 'Reach level 20', stat: 'level', goal: 20, reward: 6000 },
  { id: 'level-40', icon: 'user', name: 'Legend', desc: 'Reach level 40', stat: 'level', goal: 40, reward: 20000 },
  { id: 'daily-1', icon: 'calendar', name: 'Good Habit', desc: 'Finish a daily challenge', stat: 'dailies', goal: 1, reward: 300 },
  { id: 'daily-7', icon: 'calendar', name: 'Every Day', desc: 'Finish a daily challenge 7 days in a row', stat: 'dayStreak', goal: 7, reward: 5000 },
  { id: 'season', icon: 'gift', name: 'In Season', desc: 'Win 9 stars in one seasonal event', stat: 'seasonStars', goal: 9, reward: 3000 },
  { id: 'explorer', icon: 'globe', name: 'Explorer', desc: 'Drive on every classic map', stat: 'maps', goal: TRACKS.length, reward: 1000 },
  { id: 'cars-5', icon: 'car', name: 'Collector', desc: 'Own 5 vehicles', stat: 'owned', goal: 5, reward: 750 },
  { id: 'cars-15', icon: 'garage', name: 'Big Garage', desc: 'Own 15 vehicles', stat: 'owned', goal: 15, reward: 3000 },
  { id: 'cars-40', icon: 'garage', name: 'Curator', desc: 'Own 40 vehicles', stat: 'owned', goal: 40, reward: 8000 },
  { id: 'cars-100', icon: 'garage', name: 'Museum', desc: 'Own 100 vehicles', stat: 'owned', goal: 100, reward: 25000 },
  { id: 'golds-5', icon: 'crown', name: 'Golden Garage', desc: 'Earn all three stamps on 5 vehicles', stat: 'golds', goal: 5, reward: 4000 },
  { id: 'golds-25', icon: 'crown', name: 'Midas Touch', desc: 'Earn all three stamps on 25 vehicles', stat: 'golds', goal: 25, reward: 20000 },
  { id: 'mechanic', icon: 'gear', name: 'Mechanic', desc: 'Buy an upgrade', stat: 'upgrades', goal: 1, reward: 200 },
  { id: 'maxed', icon: 'gear', name: 'Maxed Out', desc: 'Upgrade one part to level 5', stat: 'maxUpgrade', goal: 5, reward: 1000 },
  { id: 'style', icon: 'paint', name: 'Show Off', desc: 'Fit neon lights or a body kit', stat: 'styled', goal: 1, reward: 200 },
];

export const ACHIEVEMENT_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

/** Every stat any badge reads (the only ones the save keeps). */
export const ACHIEVEMENT_STATS = [...new Set(ACHIEVEMENTS.map((a) => a.stat))];
