const API_URL = 'https://garagefinder-ar9a.onrender.com/api';

function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371;

  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) *
    Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) ** 2;

  const c = 2 * Math.atan2(
    Math.sqrt(a),
    Math.sqrt(1 - a)
  );

  return R * c;
}

async function sendRequest(endpoint, body) {
  const response = await fetch(`${API_URL}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Request failed. Please try again.');
  }

  return data;
}

// Search Google garages
export async function findNearbyGarages(
  latitude,
  longitude,
  radiusKm = 5
) {
  const data = await sendRequest('/garages', {
    latitude,
    longitude,
    radiusKm
  });

  const garages = (data.garages || [])
    .map(garage => ({
      ...garage,
      distance: typeof garage.distance === 'number'
        ? garage.distance
        : getDistance(
            latitude,
            longitude,
            garage.latitude,
            garage.longitude
          ),
      phone: null
    }))
    .sort((a, b) => a.distance - b.distance);

  return {
    garages,
    searchedDistance: data.searchedDistance || radiusKm
  };
}

// Get Google garage contact
export async function getGarageContact(placeId) {
  const data = await sendRequest('/garage-contact', {
    placeId
  });

  return data.phone;
}

// Register mechanic
export async function registerMechanic(mechanicDetails) {
  return sendRequest('/register-mechanic', mechanicDetails);
}

// Search registered mechanics
export async function fetchRegisteredMechanics(
  latitude,
  longitude,
  radiusKm = 5,
  vehicleType = ''
) {
  const data = await sendRequest('/registered-mechanics', {
    latitude,
    longitude,
    radiusKm,
    vehicleType
  });

  return (data.mechanics || [])
    .map(mechanic => ({
      ...mechanic,
      vehicleTypes: (() => {
        try {
          return Array.isArray(mechanic.vehicleTypes)
            ? mechanic.vehicleTypes
            : JSON.parse(mechanic.vehicleTypes || '[]');
        } catch {
          return [];
        }
      })(),
      distance:
        typeof mechanic.distance === 'number'
          ? mechanic.distance
          : getDistance(
              latitude,
              longitude,
              mechanic.latitude,
              mechanic.longitude
            )
    }))
    .sort((a, b) => a.distance - b.distance);
}