
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { sql, initializeDatabase } = require('./database');

const app = express();

app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;

function validCoordinates(latitude, longitude) {
  return (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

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

function getRadius(value) {
  const radius = Number(value);
  return [5, 10, 15, 20].includes(radius) ? radius : 5;
}

function parseVehicleTypes(value) {
  if (Array.isArray(value)) return value;

  try {
    const parsed = JSON.parse(value || '[]');
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // Support older comma-separated records.
  }

  return String(value || '')
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);
}

// Search Google garages
app.post('/api/garages', async (req, res) => {
  try {
    const { latitude, longitude } = req.body;
    const radiusKm = getRadius(req.body.radiusKm);

    if (!validCoordinates(latitude, longitude)) {
      return res.status(400).json({
        error: 'Valid location coordinates are required.'
      });
    }

    if (!process.env.GOOGLE_API_KEY) {
      return res.status(500).json({
        error: 'Google API key is not configured.'
      });
    }

    const response = await fetch(
      'https://places.googleapis.com/v1/places:searchNearby',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': process.env.GOOGLE_API_KEY,
          'X-Goog-FieldMask':
            'places.id,places.displayName,places.formattedAddress,places.location'
        },
        body: JSON.stringify({
          includedTypes: ['car_repair'],
          maxResultCount: 20,
          rankPreference: 'DISTANCE',
          locationRestriction: {
            circle: {
              center: {
                latitude,
                longitude
              },
              radius: radiusKm * 1000
            }
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error('Google Places error:', data);

      return res.status(response.status).json({
        error: data.error?.message || 'Google garage search failed.'
      });
    }

    const garages = (data.places || [])
      .filter(place => place.location)
      .map(place => ({
        id: place.id,
        name: place.displayName?.text || 'Garage',
        address: place.formattedAddress || 'Address unavailable',
        latitude: place.location.latitude,
        longitude: place.location.longitude,
        distance: getDistance(
          latitude,
          longitude,
          place.location.latitude,
          place.location.longitude
        )
      }))
      .sort((a, b) => a.distance - b.distance);

    res.json({
      garages,
      searchedDistance: radiusKm
    });
  } catch (error) {
    console.error('Garage search error:', error);

    res.status(500).json({
      error: 'Unable to search Google garages right now.'
    });
  }
});

// Get a Google garage phone number
app.post('/api/garage-contact', async (req, res) => {
  try {
    const { placeId } = req.body;

    if (!placeId) {
      return res.status(400).json({
        error: 'Garage place ID is required.'
      });
    }

    if (!process.env.GOOGLE_API_KEY) {
      return res.status(500).json({
        error: 'Google API key is not configured.'
      });
    }

    const response = await fetch(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`,
      {
        headers: {
          'X-Goog-Api-Key': process.env.GOOGLE_API_KEY,
          'X-Goog-FieldMask': 'nationalPhoneNumber'
        }
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error('Google contact error:', data);

      return res.status(response.status).json({
        error: 'Unable to retrieve this garage phone number.'
      });
    }

    res.json({
      phone: data.nationalPhoneNumber || null
    });
  } catch (error) {
    console.error('Garage contact error:', error);

    res.status(500).json({
      error: 'Unable to retrieve the phone number.'
    });
  }
});

// Register a mechanic in Neon
app.post('/api/register-mechanic', async (req, res) => {
  try {
    const {
      mechanicName,
      garageName,
      phone,
      address,
      latitude,
      longitude,
      services,
      vehicleTypes
    } = req.body;

    if (
      !mechanicName?.trim() ||
      !phone?.trim() ||
      !address?.trim() ||
      !validCoordinates(latitude, longitude)
    ) {
      return res.status(400).json({
        error: 'Please provide your name, phone, address and valid location.'
      });
    }

    const selectedVehicles = parseVehicleTypes(vehicleTypes);

    if (selectedVehicles.length === 0) {
      return res.status(400).json({
        error: 'Select at least one vehicle type.'
      });
    }

    const allowedVehicles = ['Bike', 'Car', 'Auto', 'Truck', 'Bus'];

    if (!selectedVehicles.every(vehicle =>
      allowedVehicles.includes(vehicle)
    )) {
      return res.status(400).json({
        error: 'One or more vehicle types are invalid.'
      });
    }

    const result = await sql`
      INSERT INTO mechanics (
        mechanicName,
        garageName,
        phone,
        address,
        latitude,
        longitude,
        services,
        vehicleTypes
      )
      VALUES (
        ${mechanicName.trim()},
        ${garageName?.trim() || ''},
        ${phone.trim()},
        ${address.trim()},
        ${latitude},
        ${longitude},
        ${services?.trim() || ''},
        ${JSON.stringify(selectedVehicles)}
      )
      RETURNING id
    `;

    res.status(201).json({
      message: 'Mechanic registered successfully!',
      mechanicId: result[0].id
    });
  } catch (error) {
    console.error('Registration error:', error);

    res.status(500).json({
      error: 'Mechanic registration failed.'
    });
  }
});

// Search registered mechanics from Neon
app.post('/api/registered-mechanics', async (req, res) => {
  try {
    const { latitude, longitude, vehicleType } = req.body;
    const radiusKm = getRadius(req.body.radiusKm);

    if (!validCoordinates(latitude, longitude)) {
      return res.status(400).json({
        error: 'Valid location coordinates are required.'
      });
    }

   const allMechanics = await sql`
  SELECT
    id,
    mechanicname AS "mechanicName",
    garagename AS "garageName",
    phone,
    address,
    latitude,
    longitude,
    services,
    createdat AS "createdAt",
    vehicletypes AS "vehicleTypes"
  FROM mechanics
`;

    const nearbyMechanics = allMechanics
      .map(mechanic => {
        const distance = getDistance(
          latitude,
          longitude,
          mechanic.latitude,
          mechanic.longitude
        );

        return {
          ...mechanic,
          vehicleTypes: parseVehicleTypes(mechanic.vehicleTypes),
          distance
        };
      })
      .filter(mechanic => {
        const withinRadius = mechanic.distance <= radiusKm;

        const supportsVehicle = !vehicleType ||
          mechanic.vehicleTypes.includes(vehicleType);

        return withinRadius && supportsVehicle;
      })
      .sort((a, b) => a.distance - b.distance);

    res.json({
      mechanics: nearbyMechanics,
      searchedDistance: radiusKm
    });
  } catch (error) {
    console.error('Mechanic search error:', error);

    res.status(500).json({
      error: 'Unable to load registered mechanics.'
    });
  }
});

// Start only after database initialization
initializeDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`GarageFinder backend running on port ${PORT}`);
    });
  })
  .catch(error => {
    console.error('Database initialization failed:', error);
    process.exit(1);
  });
