export type ActivityCategory = 'transportation' | 'food' | 'energy';

export interface EmissionFactorInfo {
  factor: number;
  unit: string;
  label: string;
  assumption: string;
}

export const TRANSPORTATION_FACTORS: Record<string, EmissionFactorInfo> = {
  car: {
    factor: 0.171,
    unit: 'km',
    label: 'Passenger Car (Petrol)',
    assumption: 'Average medium passenger vehicle (~171 g CO₂e/km, DEFRA/EPA baseline).',
  },
  motorcycle: {
    factor: 0.113,
    unit: 'km',
    label: 'Motorcycle / Scooter',
    assumption: 'Average petrol two-wheeler (~113 g CO₂e/km).',
  },
  bus: {
    factor: 0.089,
    unit: 'km',
    label: 'City Bus',
    assumption: 'Local public transit bus per passenger-km (~89 g CO₂e/km).',
  },
  train: {
    factor: 0.035,
    unit: 'km',
    label: 'Commuter / Regional Train',
    assumption: 'Rail transit per passenger-km (~35 g CO₂e/km).',
  },
  metro: {
    factor: 0.029,
    unit: 'km',
    label: 'Metro / Subway',
    assumption: 'Electric urban subway per passenger-km (~29 g CO₂e/km).',
  },
  electric_vehicle: {
    factor: 0.047,
    unit: 'km',
    label: 'Electric Vehicle (EV)',
    assumption: 'Battery electric car using grid-average electricity (~47 g CO₂e/km).',
  },
  bicycle: {
    factor: 0.0,
    unit: 'km',
    label: 'Bicycle',
    assumption: 'Zero tailpipe emissions during active cycling.',
  },
  walking: {
    factor: 0.0,
    unit: 'km',
    label: 'Walking',
    assumption: 'Zero direct transport emissions.',
  },
};

export const FOOD_FACTORS: Record<string, EmissionFactorInfo> = {
  vegan: {
    factor: 0.45,
    unit: 'portions',
    label: 'Vegan Meal',
    assumption: 'Plant-based meal average (~0.45 kg CO₂e per standard serving).',
  },
  vegetarian: {
    factor: 0.85,
    unit: 'portions',
    label: 'Vegetarian Meal',
    assumption: 'Lacto-ovo vegetarian meal average (~0.85 kg CO₂e per serving).',
  },
  eggs: {
    factor: 0.65,
    unit: 'portions',
    label: 'Eggs',
    assumption: 'Approximately 2 large eggs per portion (~0.65 kg CO₂e).',
  },
  dairy: {
    factor: 1.35,
    unit: 'portions',
    label: 'Dairy Products',
    assumption: 'Milk, cheese, or yogurt serving average (~1.35 kg CO₂e).',
  },
  fish: {
    factor: 1.65,
    unit: 'portions',
    label: 'Fish / Seafood',
    assumption: 'Standard 150g seafood portion (~1.65 kg CO₂e).',
  },
  chicken: {
    factor: 2.1,
    unit: 'portions',
    label: 'Chicken / Poultry',
    assumption: 'Standard 150g poultry portion (~2.10 kg CO₂e).',
  },
  beef: {
    factor: 6.8,
    unit: 'portions',
    label: 'Beef / Red Meat',
    assumption: 'Standard 150g beef serving (~6.80 kg CO₂e, high lifecycle footprint).',
  },
  other: {
    factor: 1.2,
    unit: 'portions',
    label: 'Other Mixed Food',
    assumption: 'Mixed processed or restaurant meal estimate (~1.20 kg CO₂e per serving).',
  },
};

export const COUNTRY_ELECTRICITY_FACTORS: Record<string, { factor: number; label: string }> = {
  'Global Average': { factor: 0.436, label: 'Global Grid Average' },
  'United States': { factor: 0.386, label: 'US EPA eGRID Average' },
  India: { factor: 0.708, label: 'India CEA Grid Average' },
  'United Kingdom': { factor: 0.207, label: 'UK DESNZ Grid Factor' },
  Germany: { factor: 0.366, label: 'Germany UBA Grid Factor' },
  France: { factor: 0.056, label: 'France Low-Carbon Grid' },
  Canada: { factor: 0.12, label: 'Canada Hydro-Dominant Grid' },
  Australia: { factor: 0.51, label: 'Australia NGA Grid Average' },
  Brazil: { factor: 0.095, label: 'Brazil Renewable-Heavy Grid' },
  Japan: { factor: 0.462, label: 'Japan Grid Average' },
};

export const ENERGY_FACTORS: Record<string, EmissionFactorInfo> = {
  electricity: {
    factor: 0.436,
    unit: 'kWh',
    label: 'Grid Electricity',
    assumption: 'Calculated using country-specific grid intensity where configured.',
  },
  lpg: {
    factor: 2.98,
    unit: 'kg',
    label: 'LPG Cooking Gas',
    assumption: 'Liquefied petroleum gas combustion (~2.98 kg CO₂e per kg).',
  },
  natural_gas: {
    factor: 2.02,
    unit: 'm3',
    label: 'Natural Gas',
    assumption: 'Pipeline natural gas combustion (~2.02 kg CO₂e per cubic meter).',
  },
  renewable: {
    factor: 0.025,
    unit: 'kWh',
    label: 'Solar / Renewable Energy',
    assumption: 'Lifecycle renewable energy factor (~0.025 kg CO₂e/kWh vs grid average).',
  },
};

export interface CalculationInput {
  category: ActivityCategory;
  activityType: string;
  quantity: number;
  trips?: number;
  unit?: string;
  country?: string;
}

export interface CalculationResult {
  category: ActivityCategory;
  activityType: string;
  label: string;
  quantity: number;
  normalizedQuantity: number;
  trips: number;
  unit: string;
  emissionFactor: number;
  emissions: number;
  calculationSource: 'externally_verified' | 'locally_estimated';
  assumptions: string;
}

const carbonInterfaceCache = new Map<string, { carbonKg: number; expiresAt: number }>();

const COUNTRY_TO_ISO: Record<string, string> = {
  'United States': 'us',
  'United Kingdom': 'gb',
  Canada: 'ca',
  Germany: 'de',
  France: 'fr',
  Australia: 'au',
  Japan: 'jp',
  Brazil: 'br',
  India: 'in',
};

async function tryCarbonInterfaceElectricity(
  kwh: number,
  country: string
): Promise<number | null> {
  const apiKey = process.env.CARBON_INTERFACE_API_KEY?.trim();
  if (!apiKey || kwh <= 0) return null;

  const iso = COUNTRY_TO_ISO[country] || 'us';
  const cacheKey = `elec:${iso}:${kwh.toFixed(2)}`;
  const cached = carbonInterfaceCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.carbonKg;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const response = await fetch('https://www.carboninterface.com/api/v1/estimates', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'electricity',
        electricity_unit: 'kwh',
        electricity_value: kwh,
        country: iso,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as {
      data?: { attributes?: { carbon_kg?: unknown } };
    };
    const carbonKg = payload?.data?.attributes?.carbon_kg;
    if (typeof carbonKg === 'number' && Number.isFinite(carbonKg) && carbonKg >= 0) {
      carbonInterfaceCache.set(cacheKey, {
        carbonKg,
        expiresAt: Date.now() + 1000 * 60 * 30,
      });
      return Number(carbonKg.toFixed(3));
    }
    return null;
  } catch {
    return null;
  }
}

export async function calculateEmissions(input: CalculationInput): Promise<CalculationResult> {
  const { category, activityType } = input;
  const rawQty = Number(input.quantity);
  if (!Number.isFinite(rawQty) || rawQty < 0 || rawQty > 100000) {
    throw new Error('Quantity must be a valid non-negative number up to 100,000.');
  }

  const trips = input.trips !== undefined ? Number(input.trips) : 1;
  if (!Number.isFinite(trips) || trips < 1 || trips > 100) {
    throw new Error('Number of trips must be between 1 and 100.');
  }

  if (category === 'transportation') {
    const info = TRANSPORTATION_FACTORS[activityType];
    if (!info) {
      throw new Error(`Unsupported transportation type: ${activityType}`);
    }
    const inputUnit = input.unit === 'miles' ? 'miles' : 'km';
    const distanceKm = inputUnit === 'miles' ? rawQty * 1.60934 : rawQty;
    const totalDistanceKm = Number((distanceKm * trips).toFixed(3));
    const emissions = Number((totalDistanceKm * info.factor).toFixed(3));

    return {
      category,
      activityType,
      label: info.label,
      quantity: rawQty,
      normalizedQuantity: totalDistanceKm,
      trips,
      unit: inputUnit,
      emissionFactor: info.factor,
      emissions,
      calculationSource: 'locally_estimated',
      assumptions: `${info.assumption} Distance (${rawQty} ${inputUnit} × ${trips} trip${trips > 1 ? 's' : ''}) = ${totalDistanceKm.toFixed(2)} km.`,
    };
  }

  if (category === 'food') {
    const info = FOOD_FACTORS[activityType];
    if (!info) {
      throw new Error(`Unsupported food category: ${activityType}`);
    }
    const emissions = Number((rawQty * info.factor).toFixed(3));
    return {
      category,
      activityType,
      label: info.label,
      quantity: rawQty,
      normalizedQuantity: rawQty,
      trips: 1,
      unit: 'portions',
      emissionFactor: info.factor,
      emissions,
      calculationSource: 'locally_estimated',
      assumptions: `${info.assumption} Approximate lifecycle estimate; actual footprint varies by sourcing.`,
    };
  }

  if (category === 'energy') {
    const info = ENERGY_FACTORS[activityType];
    if (!info) {
      throw new Error(`Unsupported energy type: ${activityType}`);
    }

    if (activityType === 'electricity') {
      const country = input.country || 'Global Average';
      const countryEntry =
        COUNTRY_ELECTRICITY_FACTORS[country] || COUNTRY_ELECTRICITY_FACTORS['Global Average'];

      const externalKg = await tryCarbonInterfaceElectricity(rawQty, country);
      if (externalKg !== null) {
        const effectiveFactor = rawQty > 0 ? Number((externalKg / rawQty).toFixed(4)) : countryEntry.factor;
        return {
          category,
          activityType,
          label: `${info.label} (${country})`,
          quantity: rawQty,
          normalizedQuantity: rawQty,
          trips: 1,
          unit: 'kWh',
          emissionFactor: effectiveFactor,
          emissions: externalKg,
          calculationSource: 'externally_verified',
          assumptions: `Verified via Carbon Interface API for ${country}.`,
        };
      }

      const emissions = Number((rawQty * countryEntry.factor).toFixed(3));
      return {
        category,
        activityType,
        label: `${info.label} (${country})`,
        quantity: rawQty,
        normalizedQuantity: rawQty,
        trips: 1,
        unit: 'kWh',
        emissionFactor: countryEntry.factor,
        emissions,
        calculationSource: 'locally_estimated',
        assumptions: `Using ${countryEntry.label} (${countryEntry.factor} kg CO₂e/kWh).`,
      };
    }

    const emissions = Number((rawQty * info.factor).toFixed(3));
    return {
      category,
      activityType,
      label: info.label,
      quantity: rawQty,
      normalizedQuantity: rawQty,
      trips: 1,
      unit: info.unit,
      emissionFactor: info.factor,
      emissions,
      calculationSource: 'locally_estimated',
      assumptions: info.assumption,
    };
  }

  throw new Error(`Unsupported activity category: ${category}`);
}
