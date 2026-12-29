// Every number the game engine uses lives here. Change the balance of the
// game in this file only. All money is in RM.

export const CONFIG = {
  STARTING_CASH: 150,
  FIRST_EVENT_DAY: 2, // must match market-event-contract.md

  // The shift
  SHIFT_SECONDS: 240,
  LAST_ARRIVAL_BEFORE_END: 30, // nobody new arrives in the last 30 seconds
  FIRST_ARRIVAL: 3,
  PATIENCE: { min: 55, max: 65 }, // seconds a customer waits, about 60
  EXTRA_PATIENCE: 5, // more seconds for each extra thing in the order
  MAX_AT_STALL: 5, // the others wait in line, and their time has not started
  CLOCK_GRACE_SECONDS: 3, // allowance for network delay when checking a shift

  // How many customers come
  BASE_CUSTOMERS: 20, // on a normal day at fair prices
  CUSTOMER_RANDOMNESS: 0.1, // plus or minus 10%
  PRICE_SENSITIVITY: 1.5, // 10% too expensive = 15% fewer customers
  MAX_DEMAND: 1.3, // cheap prices bring at most 30% more customers

  // What they order
  SECOND_LINE_CHANCE: 0.25, // chance that a customer orders two things
  QTY_WEIGHTS: { 1: 0.65, 2: 0.25, 3: 0.1 },

  // Supplier prices
  DAILY_DRIFT: 0.04, // random change of up to 4% a day
  PULL_TO_BASE: 0.15, // each day, prices recover 15% of the way to normal
  MIN_PRICE_FACTOR: 0.5, // never below half the base price
  MAX_PRICE_FACTOR: 2, // never above double the base price
}

// basePrice is for one pack. One pack holds packSize portions.
// Stock is always counted in portions, so it is always a whole number.
export const INGREDIENTS = {
  ayam: { name: 'Chicken', basePrice: 6.2, packSize: 2 },
  sosej: { name: 'Sausages', basePrice: 2.1, packSize: 3 },
  cheese_powder: { name: 'Cheese powder', basePrice: 5, packSize: 20 },
  chilli_powder: { name: 'Chilli powder', basePrice: 3, packSize: 20 },
  ori_powder: { name: 'Ori powder', basePrice: 3, packSize: 20 },
  oil: { name: 'Cooking oil', basePrice: 7, packSize: 20 },
}

// uses: ingredient portions needed for ONE serving.
// fairPrice: what customers think it is worth (also the price on day 1).
// popularity: share of customers who want it. Each group adds up to 1.
export const ITEMS = {
  ayam_gunting: { name: 'Ayam Gunting', fairPrice: 8, popularity: 0.65, uses: { ayam: 1, oil: 1 } },
  sosej: { name: 'Sosej', fairPrice: 3, popularity: 0.35, uses: { sosej: 1, oil: 1 } },
}

export const TOPPINGS = {
  cheese: { name: 'Serbuk Cheese', fairPrice: 1, popularity: 0.5, uses: { cheese_powder: 1 } },
  chilli: { name: 'Chilli', fairPrice: 0.5, popularity: 0.3, uses: { chilli_powder: 1 } },
  ori: { name: 'Ori', fairPrice: 0, popularity: 0.2, uses: { ori_powder: 1 } },
}
