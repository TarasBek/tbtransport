/* Which TomTom place categories «near me» looks for, per expense category (TomTom category numbers). */
const FUEL = 7311,
  TRUCK_STOP = 7358,
  REST_AREA = 7395,
  OPEN_PARKING = 7369,
  PARKING_GARAGE = 7313;
const REPAIR = 7310,
  RESTAURANT = 7315,
  HOTEL = 7314,
  CAR_WASH = 9155;

const BY_CATEGORY: Record<string, readonly number[]> = {
  Diesel: [FUEL, TRUCK_STOP],
  'Maut/Vignette': [FUEL, REST_AREA],
  Parken: [OPEN_PARKING, PARKING_GARAGE, TRUCK_STOP, REST_AREA],
  'Service/Reparatur': [REPAIR],
  Reifen: [REPAIR],
  'Spesen/Essen': [RESTAURANT, REST_AREA, TRUCK_STOP],
  Unterkunft: [HOTEL],
  Waschen: [CAR_WASH],
};

/** empty: no fitting category, then «near me» searches by name instead */
export const nearCategories = (cat: string): readonly number[] => BY_CATEGORY[cat] ?? [];
