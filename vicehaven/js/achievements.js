/*
 * achievements.js — trophies for the things worth doing in Vicehaven, and
 * the 100% completion tally (pause menu → Progress).
 *
 * A world system (main.js WORLD_SYSTEMS). Achievements belong to the player,
 * not the save: they're kept in this browser across new games. Completion
 * is per save: story jobs, side stories, other jobs, stunt jumps, lanterns,
 * districts visited, properties owned, and the achievements themselves.
 *
 * Unlocking shows a banner at the top of the screen with a chime. Most are
 * checked twice a second from the game's state; some come from events.
 *
 *   game.achievements.unlock(id)      (other systems may call it)
 *   game.achievements.progress()      → { percent, cats, list }
 */
(function () {
  'use strict';

  const VH = window.VH;

  const PROFILE_KEY = 'vicehaven.achievements.v1';

  // [id, category, icon, title, how]
  const LIST = [
    ['first_job', 'Story', '🎬', 'Back in Business', 'Finish your first story job.'],
    ['story_10', 'Story', '📈', 'Making a Name', 'Finish 10 story jobs.'],
    ['story_all', 'Story', '👑', "Vicehaven's Finest", 'Finish the story.'],
    ['side_story', 'Story', '🤝', 'Side Hustle', 'Finish a job in one of the side stories.'],
    ['race_win', 'Story', '🏁', 'Street King', 'Win a street race.'],
    ['challenge_gold', 'Story', '🥇', 'Gold Standard', 'Win a gold medal in a challenge.'],
    ['first_steal', 'Driving', '🚗', 'Borrowed, Not Stolen', 'Take your first car.'],
    ['steal_25', 'Driving', '🔑', 'Joyrider', 'Take 25 cars.'],
    ['speed_200', 'Driving', '⚡', 'Speed Demon', 'Hit 200 km/h in a car.'],
    ['big_air', 'Driving', '🚀', 'Big Air', 'Stay in the air for 3 seconds in a car.'],
    ['stunt_5', 'Driving', '🎯', 'Daredevil', 'Clear 5 stunt jumps.'],
    // WILD: STUNTS (streetscore.js, stuntphys.js, stuntpark.js, rampages.js).
    ['barrel_roll', 'Driving', '🌀', 'Barrel Roll', 'Land a barrel roll in a car.'],
    ['two_wheels', 'Driving', '🛞', 'Two Wheels Good', 'Hold a car on two wheels for 3 seconds.'],
    ['loop', 'Driving', '➰', 'Loop the Loop', 'Drive all the way round the loop at the Gravity Yard.'],
    ['combo_10k', 'Driving', '🔥', 'Street Style', 'Bank a 10,000-point street score.'],
    ['combo_100k', 'Driving', '💥', 'Showboat', 'Bank a 100,000-point street score.'],
    ['gravity_gold', 'Driving', '🥇', 'Gravity Defied', 'Win gold at the Gravity Yard.'],
    ['stunt_all', 'Driving', '🔥', 'Fearless', 'Clear every stunt jump.'],
    ['near_miss', 'Driving', '😬', 'Close Shave', 'Make 25 near misses in traffic.'],
    ['road_trip', 'Driving', '🛣', 'Road Trip', 'Drive 50 km.'],
    ['taxi_10', 'Driving', '🚕', 'Fare Play', 'Finish 10 taxi fares.'],
    ['respray', 'Driving', '🎨', 'Fresh Coat', 'Respray a car at a spray shop.'],
    ['ground_crew', 'Driving', '🧳', 'Ground Crew', 'Drive a baggage tug at the airport.'],
    ['wheelie', 'Driving', '🏍', 'Front Wheel Optional', 'Hold a wheelie on a motorbike for 5 seconds.'],
    ['tune_first', 'Driving', '🔧', 'Monkey Business', 'Have a part fitted at Torque Monkeys.'],
    ['tune_max', 'Driving', '🏎', 'Fully Loaded', 'Fit the Monkey Mk IV engine, a turbo, race brakes and the race nitro system to one car.'],
    ['tune_show', 'Driving', '💜', 'Low and Glowing', 'Have a car fitted with neon, a livery, lowered suspension and your own number plate.'],
    ['lockup_full', 'Life', '🔑', 'The Collection', 'Fill all four bays of your lock-up.'],
    ['first_flight', 'Flying', '✈', 'Wheels Up', 'Take off in a plane.'],
    ['heli', 'Flying', '🚁', 'Rotorhead', 'Take off in a helicopter.'],
    ['jet', 'Flying', '🛩', 'Afterburner', 'Take off in the Talon jet.'],
    ['airliner', 'Flying', '🛫', 'Captain Mercer', 'Take off in the Albatross airliner.'],
    ['frequent_flyer', 'Flying', '🧳', 'Frequent Flyer', 'Walk onto an airliner from a jet bridge.'],
    ['captain_speaking', 'Flying', '🎙', 'Captain Speaking', 'Take an airliner from the gate.'],
    ['self_checkin', 'Flying', '🛄', 'Self Check-In', 'Steal an aircraft from the ground at the airport, like a car.'],
    ['skydive', 'Flying', '🪂', 'Leap of Faith', 'Bail out of an aircraft in the air.'],
    ['wingsuit', 'Flying', '🦅', 'Birdman', 'Spread a wingsuit in a freefall.'],
    ['wing_base', 'Flying', '🏙', 'Off the Edge', 'BASE jump off a skyscraper roof.'],
    ['wing_prox', 'Flying', '🌬', 'Proximity Pilot', 'Fly a wingsuit within 5 m of the ground or a building at over 180 km/h.'],
    ['wing_all', 'Flying', '◎', 'Ring Master', 'Finish every wingsuit course.'],
    ['wing_gold', 'Flying', '🥇', 'Golden Wings', 'Win gold on every wingsuit course.'],
    ['jetpack', 'Flying', '🚀', 'Rocket Man', 'Find the rocket pack.'],
    ['jet_wanted', 'Flying', '🚨', 'Unlicensed Aircraft', 'Get a wanted level flying the jetpack.'],
    ['base_wanted', 'Flying', '🚔', 'Elevator Pitch', 'BASE jump off a skyscraper with the police after you.'],
    ['first_star', 'Crime', '⭐', 'Wanted', 'Get a wanted level.'],
    ['five_stars', 'Crime', '🌟', 'Most Wanted', 'Reach five stars.'],
    ['evade', 'Crime', '💨', 'Getaway', 'Lose the police.'],
    ['evade_3', 'Crime', '👻', 'Ghost', 'Lose a wanted level of three stars or more.'],
    ['holdup', 'Crime', '💰', 'Hands Up', 'Hold up a corner shop.'],
    ['holdup_clean', 'Crime', '🤫', 'Inside Job', 'Pull off a clean hold-up: no alarm, nobody gets away, the camera shot out.'],
    ['holdup_safe', 'Crime', '🔐', 'Safecracker', 'Make a clerk open the safe, and take what is inside.'],
    ['holdup_hero', 'Crime', '😤', 'Not Today, Hero', 'Catch a clerk reaching under the counter and make him think again.'],
    ['holdup_all', 'Crime', '🏪', 'Every Till in Town', 'Hold up every shop in Vicehaven.'],
    ['tank', 'Crime', '🪖', 'Heavy Metal', 'Take the tank for a drive.'],
    ['busted', 'Crime', '🚓', 'Bad Day', 'Get arrested.'],
    ['lockdown', 'Crime', '🚨', 'Lockdown', 'Set off a security alert at the airport.'],
    ['grounded', 'Crime', '🛑', 'Grounded', 'Stop every flight at the airport: set an airliner on fire.'],
    ['rampage_one', 'Combat', '💀', 'Rampage!', 'Finish a rampage.'],
    ['rampage_all', 'Combat', '☠️', 'Skull Collector', 'Finish all 12 rampages.'],
    ['gunshop', 'Combat', '🛒', 'Shopping Spree', 'Buy something at Bayline Arms.'],
    ['headshots', 'Combat', '🎯', 'Sharpshooter', 'Land 25 headshots.'],
    ['stun', 'Combat', '⚡', 'Shocking', 'Drop someone with the Jolt stun gun.'],
    ['rocket_car', 'Combat', '🚀', 'Special Delivery', 'Blow up a car with a rocket.'],
    ['scavenger', 'Combat', '📦', 'Scavenger', 'Pick up 25 weapons, ammo, armour or first-aid kits.'],
    ['arsenal', 'Combat', '🧰', 'Arsenal', 'Carry every weapon at once.'],
    ['baggage_reclaimed', 'Combat', '👕', 'Baggage Reclaimed', 'Shoot a suitcase open.'],
    ['rep_10', 'Hustle', '⭐', 'Somebody', 'Reach Street Rep level 10.'],
    ['rep_25', 'Hustle', '🌟', 'Big Name', 'Reach Street Rep level 25.'],
    ['rep_50', 'Hustle', '👑', 'Legend of Vicehaven', 'Reach Street Rep level 50.'],
    ['daily_all', 'Hustle', '📅', 'Clocked In', 'Finish all three Daily Hustles in one day.'],
    ['daily_7', 'Hustle', '🔥', 'Seven Days a Week', 'Keep a Daily Hustle streak going for 7 days.'],
    ['chop_first', 'Hustle', '🔧', 'Strip It', 'Sell a car at a chop shop.'],
    ['chop_hot', 'Hustle', '🌶', 'Hot Property', 'Sell a car from the chop shop hot list.'],
    ['chop_25', 'Hustle', '🏭', 'Parts Department', 'Sell 25 cars at chop shops.'],
    ['paramedic_10', 'Hustle', '🚑', 'Lifesaver', 'Finish level 10 of the paramedic job.'],
    ['vigilante_10', 'Hustle', '🚓', 'Night Shift', 'Finish level 10 of the vigilante job.'],
    ['courier_10', 'Hustle', '📦', 'Signed For', 'Finish level 10 of the courier job.'],
    ['street_10', 'Hustle', '🤝', 'Good Samaritan', 'Help 10 people out on the street.'],
    ['cash_van', 'Hustle', '💰', 'Armoured Car', 'Crack open a cash van.'],
    ['stash_20', 'Hustle', '🎒', 'Treasure Hunter', 'Find 20 hidden cash stashes.'],
    ['stash_all', 'Hustle', '💎', 'Every Last Note', 'Find every hidden cash stash.'],
    ['empire', 'Hustle', '🏢', 'Empire', 'Fully upgrade a business.'],
    ['tourist', 'Explorer', '🗺', 'Tourist', 'Visit 6 districts.'],
    ['explorer', 'Explorer', '🧭', 'Explorer', 'Visit every district.'],
    ['pier_end', 'Explorer', '🌊', 'End of the Line', 'Walk to the end of Oceanview Pier.'],
    ['sky_high', 'Explorer', '🏙', 'On Top of the World', 'Stand on the roof of one of the tallest towers.'],
    ['lanterns_10', 'Explorer', '🏮', 'Lantern Keeper', 'Find 10 lost lanterns.'],
    ['lanterns_all', 'Explorer', '✨', 'Every Last Light', 'Find every lost lantern.'],
    ['storm', 'Explorer', '⛈', 'Singing in the Rain', 'Spend a minute out in a thunderstorm.'],
    ['shuttle_all', 'Explorer', '🚏', 'Next Stop: Everywhere', 'Unlock all eight Sunloop Shuttle stops.'],
    ['dive_in', 'Water', '🤽', 'Into the Blue', 'Dive into the water off a quay, a jetty or the seawall.'],
    ['swim_1k', 'Water', '🏊', 'Making Waves', 'Swim a kilometre.'],
    ['boat_first', 'Water', '🚤', 'Sea Legs', 'Take a boat out.'],
    ['boat_all', 'Water', '⚓', 'Admiral', 'Take out every kind of boat: the jet ski, the launch, the speedboat, the powerboat, the police boat, the airboat, a rowing boat and a kayak.'],
    ['boat_120', 'Water', '💨', 'Full Throttle', 'Hit 120 km/h on the water.'],
    ['boat_air', 'Water', '🌊', 'Wave Hopper', 'Hop a boat off a wake and keep it out of the water for over half a second.'],
    ['police_boat', 'Water', '🚨', 'Coastguard', 'Take a police boat.'],
    ['boat_race', 'Water', '🏁', 'Bow Wave', 'Finish a boat race.'],
    ['boat_race_gold', 'Water', '🥇', 'Harbour Master', 'Win gold in every boat race.'],
    ['dance', 'Life', '💃', 'Dance Machine', 'Finish a dance at the Velvet Tide.'],
    ['rich_100k', 'Life', '💵', 'Six Figures', 'Have $100,000.'],
    ['rich_1m', 'Life', '💎', 'Millionaire', 'Have $1,000,000.'],
    ['landlord', 'Life', '🏢', 'Landlord', 'Buy a property.'],
    ['mogul', 'Life', '🏦', 'Mogul', 'Own every property in town.'],
    ['photo', 'Life', '📷', 'Shutterbug', 'Take a picture in photo mode.'],
    ['fair_rides', 'Life', '🎡', 'All the Fun of the Fair', 'Ride every ride at Wonder Wharf.'],
    ['fair_midway', 'Life', '🎯', 'Midway Master', 'Win tickets at every stall game and arcade cabinet at Wonder Wharf.'],
    ['fair_arcade', 'Life', '🕹', 'Top of the Table', 'Beat the top score on an Arcade Row cabinet.'],
    ['fair_giant', 'Life', '🦀', 'Crab Champion', 'Win the giant plush crab at the Prize Shack.'],
    ['casino_visit', 'Casino', '🎰', 'Big Night Out', 'Walk onto the floor of the Gilded Gull.'],
    ['casino_first', 'Casino', '🪙', 'Feeling Lucky', 'Place your first bet at the Gilded Gull.'],
    ['casino_blackjack', 'Casino', '🃏', 'Twenty-One', 'Get a blackjack.'],
    ['casino_straight', 'Casino', '🎯', 'Single Number', 'Win a straight-up bet at roulette.'],
    ['casino_jackpot', 'Casino', '💰', 'Jackpot!', 'Line up three jackpot symbols on a Gilded Gull slot machine.'],
    ['casino_highroller', 'Casino', '🎩', 'High Roller', 'Win $50,000 on a single hand, spin or pull.'],
    ['casino_ahead', 'Casino', '📈', 'Beating the House', 'Be $100,000 up at the Gilded Gull.'],
    ['heist_preps', 'Casino', '🗂', 'Doing Your Homework', 'Finish all three prep jobs for the Gilded Cage.'],
    ['heist_quiet', 'Casino', '🤫', 'Silent Partner', 'Pull off the Gilded Cage the quiet way without setting off the alarm.'],
    ['heist_loud', 'Casino', '💥', 'Bringing the House Down', 'Pull off the Gilded Cage the loud way.'],
    ['heist_max', 'Casino', '🏦', 'Cleaned Out', 'Take home $1,500,000 or more from one Gilded Cage.'],
    ['hundred', 'Life', '🏆', 'Vicehaven 100%', 'Reach 100% completion.'],
    // Outbreak (outbreak.js: Title → Arcade).
    ['ob_wave5', 'Arcade', '☣', 'Still Breathing', 'Clear wave 5 in Outbreak.'],
    ['ob_wave10', 'Arcade', '🧟', 'Last One Standing', 'Clear wave 10 in Outbreak.'],
    ['ob_brute', 'Arcade', '🪓', 'The Bigger They Are', 'Put down a brute in Outbreak.'],
    ['ob_combo', 'Arcade', '🔥', 'Bloodbath', 'Reach the x8 multiplier in Outbreak.'],
    ['ob_chain', 'Arcade', '💥', 'Pop Goes the Bloater', 'Take out 5 of the Hungry with bloater bursts in one game of Outbreak.'],
    ['ob_gates', 'Arcade', '🚧', 'Room to Breathe', 'Open every gate in one game of Outbreak.'],
    ['ob_handy', 'Arcade', '🔨', 'Handyman', 'Nail 50 planks back onto the barricades in Outbreak.'],
    ['ob_score', 'Arcade', '🏅', 'High Roller', 'Score 50,000 in one game of Outbreak.'],
  ].map(([id, cat, icon, title, how]) => ({ id, cat, icon, title, how }));
  const BY_ID = new Map(LIST.map((a) => [a.id, a]));

  /** The story DLC's name, for its Progress rows. */
  function dlcTitle() {
    const D = VH.Data && VH.Data.story && VH.Data.story.dlc;
    return (D && D.title) || 'Story DLC';
  }

  function loadProfile() {
    try {
      const d = JSON.parse(localStorage.getItem(PROFILE_KEY));
      if (d && typeof d === 'object') return { unlocked: d.unlocked || {}, n: d.n || {} };
    } catch (e) {
      // Fall through to a fresh profile.
    }
    return { unlocked: {}, n: {} };
  }

  class Achievements {
    constructor(game) {
      this.game = game;
      this.saveKey = 'progress';
      this.profile = loadProfile();
      this.visited = new Set(); // districts seen in this save
      this.driven = 0; //         metres driven in this save
      this._t = 0;
      this._dirty = false;
      this._queue = [];
      this._later = new Set(); // earned in photo mode: awarded back in the game
      this._showing = false;
      this._maxHeat = 0;
      this._stormT = 0;
      this._buildDom();
      this._bind();
    }

    // ------------------------------------------------------------ profile
    get count() {
      return Object.keys(this.profile.unlocked).length;
    }

    has(id) {
      return !!this.profile.unlocked[id];
    }

    unlock(id) {
      if (this.game.mp && this.game.mp.active) return false; // Multiplayer: trophies are the story game's
      const a = BY_ID.get(id);
      if (!a || this.has(id)) return false;
      const g = this.game;
      if (g.outbreak && g.outbreak.active && a.cat !== 'Arcade') return false; // (in Outbreak only its own trophies count)
      if (g.state === 'photo') this._later.add(id);
      if (g.state !== 'playing' && g.state !== 'dialog') return false;
      this.profile.unlocked[id] = new Date().toISOString().slice(0, 10);
      this._save();
      this._queue.push(a);
      this._next();
      VH.events.emit('achievement:unlocked', { id, title: a.title });
      return true;
    }

    _bump(key, by) {
      if (this.game.mp && this.game.mp.active) return 0; // (nor its counters)
      if (this.game.outbreak && this.game.outbreak.active) return 0; // (Outbreak's headshots and pickups aren't the story's)
      this.profile.n[key] = (this.profile.n[key] || 0) + by;
      this._dirty = true;
      return this.profile.n[key];
    }

    _save() {
      this._dirty = false;
      try {
        localStorage.setItem(PROFILE_KEY, JSON.stringify(this.profile));
      } catch (e) {
        // Private mode: they last until the tab closes.
      }
    }

    // ------------------------------------------------------------- banner
    _buildDom() {
      const el = (tag, cls, text) => {
        const n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text !== undefined) n.textContent = text;
        return n;
      };
      const b = el('div', 'ach-banner');
      this._bIcon = el('div', 'ach-icon');
      const text = el('div', 'ach-text');
      this._bTitle = el('div', 'ach-title');
      this._bHow = el('div', 'ach-how');
      text.append(el('div', 'ach-kicker', 'Achievement unlocked'), this._bTitle, this._bHow);
      b.append(this._bIcon, text);
      (this.game.hud && this.game.hud.root ? this.game.hud.root : document.body).append(b);
      this._banner = b;
    }

    _next() {
      if (this._showing || !this._queue.length) return;
      const a = this._queue.shift();
      this._showing = true;
      this._bIcon.textContent = a.icon;
      this._bTitle.textContent = a.title;
      this._bHow.textContent = a.how;
      this._banner.classList.add('is-on');
      this._chime();
      setTimeout(() => {
        this._banner.classList.remove('is-on');
        setTimeout(() => {
          this._showing = false;
          this._next();
        }, 450);
      }, 4200);
    }

    /** Back to the title: the waiting unlock banners go (they were this game's), and the one showing leaves now. */
    clearToasts() {
      this._queue.length = 0;
      if (this._banner) this._banner.classList.remove('is-on');
    }

    _chime() {
      const au = this.game.audio;
      if (!au || !au.ready || !au._tone) return;
      const t = au.ctx.currentTime;
      [659, 880, 1175].forEach((f, i) => au._tone({ t: t + i * 0.09, freq: f, wave: 'triangle', peak: 0.09, attack: 0.01, decay: 0.45 }));
    }

    // ------------------------------------------------------------- events
    _bind() {
      const g = this.game;
      const mine = (v) => v && v === g.player.vehicle;
      VH.events.on('mission:pass', (e) => {
        const m = e.m || {};
        if (m._chain) this.unlock('side_story');
        if (m.giver === 'race') this.unlock('race_win');
      });
      VH.events.on('challenge:finish', (e) => {
        if (e.medal === 'gold') this.unlock('challenge_gold');
      });
      VH.events.on('vehicle:land', (e) => {
        if (mine(e.v) && e.v.kind === 'car' && e.airTime >= 3) this.unlock('big_air');
      });
      VH.events.on('vehicle:nearMiss', (e) => {
        if (mine(e.v) && this._bump('nearMiss', 1) >= 25) this.unlock('near_miss');
      });
      VH.events.on('aircraft:takeoff', (e) => {
        const v = e.v;
        if (!v || v.driver !== 'player') return;
        if (v.kind === 'heli') this.unlock('heli');
        else this.unlock('first_flight');
        if (v.type === 'talon') this.unlock('jet');
        if (v.type === 'albatross') this.unlock('airliner');
      });
      VH.events.on('vehicle:exit', (e) => {
        if (e.air && e.v && (e.v.kind === 'plane' || e.v.kind === 'heli')) this.unlock('skydive');
      });
      VH.events.on('vehicle:enter', (e) => {
        if (e.v && e.v.kind === 'tank') this.unlock('tank');
      });
      VH.events.on('police:level', (e) => {
        if (e.level >= 1) this.unlock('first_star');
        if (e.level >= 5) this.unlock('five_stars');
        if (e.level > 0) this._maxHeat = Math.max(this._maxHeat, e.level);
        else if (e.reason !== 'evaded') this._maxHeat = 0;
      });
      VH.events.on('police:evaded', () => {
        this.unlock('evade');
        if (this._maxHeat >= 3) this.unlock('evade_3');
        this._maxHeat = 0;
      });
      VH.events.on('player:arrested', () => this.unlock('busted'));
      VH.events.on('respray:done', () => this.unlock('respray'));
      // Torque Monkeys and the lock-up (tuneshops.js, garage.js).
      VH.events.on('tune:bought', (e) => {
        this.unlock('tune_first');
        const m = (e && e.mods) || {};
        if (m.engine === 4 && m.turbo && m.brakes === 3 && m.nitro === 3) this.unlock('tune_max');
        if (m.neon && m.livery && m.plate && (m.susp === 1 || m.susp === 2)) this.unlock('tune_show');
      });
      VH.events.on('garage:stored', () => {
        const G = this.game.garage;
        if (G && G.cars && G.cars.length >= VH.Garage.SLOTS) this.unlock('lockup_full');
      });
      VH.events.on('bike:wheelie', (e) => {
        if (mine(e.v) && e.time >= 5) this.unlock('wheelie');
      });
      VH.events.on('property:bought', () => this.unlock('landlord'));
      VH.events.on('photo:taken', () => this.unlock('photo'));
      VH.events.on('gunshop:buy', () => this.unlock('gunshop'));
      // Hold-ups (holdup.js).
      VH.events.on('holdup:bag', (e) => {
        if (e.clean) this.unlock('holdup_clean');
        if (!e.s) return;
        this._bump('shop:' + e.s.id, 1);
        const shops = (this.game.stores && this.game.stores.list) || [];
        if (shops.length && shops.every((s) => this.profile.n['shop:' + s.id] > 0)) this.unlock('holdup_all');
      });
      VH.events.on('holdup:safe', () => this.unlock('holdup_safe'));
      // The Hustle update (rep.js, dailies.js, chopshops.js, oddjobs.js, encounters.js, stashes.js).
      VH.events.on('rep:levelup', (e) => {
        if (e.level >= 10) this.unlock('rep_10');
        if (e.level >= 25) this.unlock('rep_25');
        if (e.level >= 50) this.unlock('rep_50');
      });
      VH.events.on('daily:all', (e) => {
        this.unlock('daily_all');
        if ((e.streak || 0) >= 7) this.unlock('daily_7');
      });
      VH.events.on('chop:sold', (e) => {
        this.unlock('chop_first');
        if (e.hot) this.unlock('chop_hot');
        if (this._bump('chopped', 1) >= 25) this.unlock('chop_25');
      });
      VH.events.on('oddjob:level', (e) => {
        if (e.level >= 10 && BY_ID.has(e.job + '_10')) this.unlock(e.job + '_10');
      });
      VH.events.on('encounter:done', (e) => {
        if (e.good && this._bump('helped', 1) >= 10) this.unlock('street_10');
        if (/van/.test(e.kind || '')) this.unlock('cash_van');
      });
      VH.events.on('stash:found', () => {
        const st = this.game.stashes;
        if (!st) return;
        if (st.found >= 20) this.unlock('stash_20');
        if (st.total && st.found >= st.total) this.unlock('stash_all');
      });
      VH.events.on('property:upgraded', (e) => {
        if (e.tier >= 3) this.unlock('empire');
      });
      VH.events.on('holdup:hero', (e) => {
        if (e.backedDown) this.unlock('holdup_hero');
      });
      VH.events.on('agent:stunned', (e) => {
        if (e.source === 'player') this.unlock('stun');
      });
      VH.events.on('combat:hit', (e) => {
        if (e.head && this._bump('headshots', 1) >= 25) this.unlock('headshots');
      });
      VH.events.on('combat:rocketCar', () => this.unlock('rocket_car'));
      VH.events.on('pickup:collected', () => {
        if (this._bump('pickups', 1) >= 25) this.unlock('scavenger');
      });
    }

    // ------------------------------------------------------------- update
    update(dt) {
      const g = this.game;
      if (this._later.size) {
        for (const id of this._later) this.unlock(id);
        this._later.clear();
      }
      const p = g.player;
      const v = p.inVehicle ? p.vehicle : null;
      if (v && v.kind === 'car' && !v.wrecked) {
        const d = Math.abs(v.speed) * dt;
        this.driven += d;
        if (this._bump('driven', d) >= 50000) this.unlock('road_trip');
        if (Math.abs(v.speed) * 3.6 >= 200) this.unlock('speed_200');
      }
      // Out in a storm, on foot and not under a roof.
      const w = g.weather;
      if (w && w.cur && w.cur.storm && !w.sheltered && !v) {
        this._stormT += dt;
        if (this._stormT >= 60) this.unlock('storm');
      }
      this._t -= dt;
      if (this._t > 0) return;
      this._t = 0.5;
      this._check();
      if (this._dirty) this._save();
    }

    /** The checks that read the game's state (twice a second). */
    _check() {
      const g = this.game;
      const p = g.player;
      const lay = g.layout;
      const pos = p.pos;
      const d = lay.districtAt ? lay.districtAt(pos.x, pos.z) : null;
      if (d && !this.visited.has(d.id)) {
        this.visited.add(d.id);
        this._bump('district:' + d.id, 1);
      }
      const seen = (VH.Data.districts || []).filter((x) => this.profile.n['district:' + x.id]).length;
      if (seen >= 6) this.unlock('tourist');
      if (seen >= (VH.Data.districts || []).length) this.unlock('explorer');
      const c = this._counts();
      if (c.story >= 1) this.unlock('first_job');
      if (c.story >= 10) this.unlock('story_10');
      if (c.storyTotal && c.story >= c.storyTotal) this.unlock('story_all');
      const s = p.stats;
      if (s.carsStolen >= 1) this.unlock('first_steal');
      if (s.carsStolen >= 25) this.unlock('steal_25');
      if ((s.dances || 0) >= 1) this.unlock('dance');
      if (p.money >= 100000) this.unlock('rich_100k');
      if (p.money >= 1000000) this.unlock('rich_1m');
      if (g.stores && g.stores.robbed >= 1) this.unlock('holdup');
      if (g.combat && !g.combat.loan && (VH.Data.weapons || []).every((w) => g.combat.has(w.id))) this.unlock('arsenal'); // (not with a rampage's gun on loan)
      if (c.jumps >= 5) this.unlock('stunt_5');
      if (c.jumpsTotal && c.jumps >= c.jumpsTotal) this.unlock('stunt_all');
      if (c.lanterns >= 10) this.unlock('lanterns_10');
      if (c.lanternsTotal && c.lanterns >= c.lanternsTotal) this.unlock('lanterns_all');
      if (c.fares >= 10) this.unlock('taxi_10');
      if (c.propsTotal && c.props >= c.propsTotal) this.unlock('mogul');
      // The end of the pier, and the top of the skyline.
      const pier = lay.waterfront && lay.waterfront.pier;
      if (pier && pos.x > pier.x1 - 10 && pos.x < pier.x1 + 3 && pos.z > pier.z0 && pos.z < pier.z1) this.unlock('pier_end'); // (not anywhere east of it: the island is out there)
      const tallest = (g.world && g.world.stats && g.world.stats.tallest) || 150;
      if (!p.inVehicle && p.grounded && pos.y >= Math.min(150, tallest * 0.75)) this.unlock('sky_high'); // (standing: not skydiving past)
      if (this.progress().percent >= 100) this.unlock('hundred');
    }

    /** Raw counts for completion and the checks. */
    _counts() {
      const g = this.game;
      const m = g.missions;
      const out = { story: 0, storyTotal: 0, side: 0, sideTotal: 0, dlc: 0, dlcTotal: 0, dlcSide: 0, dlcSideTotal: 0, jobs: 0, jobsTotal: 0, jumps: 0, jumpsTotal: 0, lanterns: 0, lanternsTotal: 0, fares: 0, props: 0, propsTotal: 0 };
      if (m && m.all) {
        for (const [id, def] of m.all) {
          const done = !!(m.completed && m.completed[id]);
          if (def._main) {
            out.storyTotal++;
            if (done) out.story++;
          } else if (def._dlc) {
            // The story DLC counts on its own (main jobs, then its side stories).
            const k = def._dlcMain ? 'dlc' : 'dlcSide';
            out[k + 'Total']++;
            if (done) out[k]++;
          } else if (def._chain) {
            out.sideTotal++;
            if (done) out.side++;
          } else if (def.activity && !def.repeatable) {
            out.jobsTotal++;
            if (done) out.jobs++;
          }
        }
      }
      const a = g.activities && g.activities.completion;
      if (a) Object.assign(out, { jumps: a.jumps, jumpsTotal: a.jumpsTotal, lanterns: a.lanterns, lanternsTotal: a.lanternsTotal, fares: a.fares });
      const pr = g.properties;
      if (pr && pr.list) {
        out.propsTotal = pr.list.length;
        out.props = pr.list.filter((x) => pr.owned[x.id]).length;
      }
      // The Hustle update: stashes found, odd-job levels cleared.
      const st = g.stashes;
      out.stashes = st && st.total ? st.found || 0 : 0;
      out.stashesTotal = st && st.total ? st.total : 0;
      const oj = g.oddJobs && g.oddJobs.jobs ? g.oddJobs.jobs() : [];
      out.oddLevels = oj.reduce((n, j) => n + Math.min(j.maxLevel || 10, j.cleared || 0), 0);
      out.oddLevelsTotal = oj.reduce((n, j) => n + (j.maxLevel || 10), 0);
      return out;
    }

    /** Completion, by category, and every achievement (for the Progress screen; a category with no total is left out). */
    progress() {
      const c = this._counts();
      const districts = (VH.Data.districts || []).length;
      const ach = LIST.filter((a) => a.id !== 'hundred' && a.cat !== 'Arcade'); // (Outbreak's are apart from the story)
      const cats = [
        { label: 'Story jobs', done: c.story, total: c.storyTotal, weight: 35 },
        { label: 'Side stories', done: c.side, total: c.sideTotal, weight: 12 },
        { label: dlcTitle(), done: c.dlc, total: c.dlcTotal, weight: 20 },
        { label: dlcTitle() + ': side stories', done: c.dlcSide, total: c.dlcSideTotal, weight: 7 },
        { label: 'Races and other jobs', done: c.jobs, total: c.jobsTotal, weight: 8 },
        { label: 'Stunt jumps', done: c.jumps, total: c.jumpsTotal, weight: 7 },
        { label: 'Lost lanterns', done: c.lanterns, total: c.lanternsTotal, weight: 7 },
        { label: 'Districts visited', done: this.visited.size, total: districts, weight: 5 },
        { label: 'Properties owned', done: c.props, total: c.propsTotal, weight: 8 },
        { label: 'Cash stashes', done: c.stashes, total: c.stashesTotal, weight: 5 },
        { label: 'Odd job levels', done: c.oddLevels, total: c.oddLevelsTotal, weight: 5 },
        { label: 'Achievements', done: ach.filter((a) => this.has(a.id)).length, total: ach.length, weight: 18 },
      ];
      let sum = 0;
      let wsum = 0;
      for (const k of cats) {
        if (!k.total) continue;
        sum += k.weight * Math.min(1, k.done / k.total);
        wsum += k.weight;
      }
      const percent = wsum ? Math.floor((sum / wsum) * 1000) / 10 : 0;
      return {
        percent,
        cats,
        list: LIST.map((a) => Object.assign({ unlocked: this.profile.unlocked[a.id] || null }, a)),
        unlocked: this.count,
        total: LIST.length,
      };
    }

    stats() {
      return [['Achievements', this.count + ' / ' + LIST.length], ['Distance driven', (this.driven / 1000).toFixed(1) + ' km'], ['Completion', this.progress().percent + '%']];
    }

    serialize() {
      return { visited: [...this.visited], driven: Math.round(this.driven) };
    }

    load(d) {
      this.visited = new Set((d && d.visited) || []);
      this.driven = (d && +d.driven) || 0;
      this._maxHeat = 0;
      this._stormT = 0;
    }

    /** A new game (or before loading one): this save's tallies start again; the trophies stay. */
    reset() {
      this.visited = new Set();
      this.driven = 0;
      this._maxHeat = 0;
      this._stormT = 0;
    }
  }

  Achievements.LIST = LIST;
  VH.Achievements = Achievements;
})();
