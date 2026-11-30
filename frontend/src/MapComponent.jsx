import { useEffect } from 'react'

import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Marker,
  Popup,
  useMap
} from 'react-leaflet'

import 'leaflet/dist/leaflet.css'

function MapUpdater({ location }) {
  const map = useMap()

  useEffect(() => {
    if (location) {
      map.setView(
        [location.latitude, location.longitude],
        map.getZoom()
      )
    }
  }, [location, map])

  return null
}

function MapComponent({
  location,
  garages = [],
  mechanics = []
}) {
  if (!location) {
    return <p>Please detect your location first.</p>
  }

  const position = [
    location.latitude,
    location.longitude
  ]

  return (
    <div style={{ width: '100%', height: '450px' }}>
      <MapContainer
        center={position}
        zoom={13}
        style={{
          height: '100%',
          width: '100%',
          borderRadius: '12px'
        }}
      >
        <MapUpdater location={location} />

        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Traveller's current location */}
        <CircleMarker
          center={position}
          radius={10}
          pathOptions={{
            color: '#ffffff',
            weight: 3,
            fillColor: '#2563eb',
            fillOpacity: 1
          }}
        >
          <Popup>
            <strong>Your Current Location</strong>
          </Popup>
        </CircleMarker>

        {/* Google Places garages */}
        {garages.map(garage => (
          <Marker
            key={`google-${garage.id}`}
            position={[
              garage.latitude,
              garage.longitude
            ]}
          >
            <Popup>
              <strong>{garage.name}</strong>
              <br />
              {garage.address}
              <br />
              <span>Google Places result</span>
              {typeof garage.distance === 'number' && (
                <p>{garage.distance.toFixed(2)} km away</p>
              )}
            </Popup>
          </Marker>
        ))}

        {/* Mechanics registered on GarageFinder */}
        {mechanics.map(mechanic => (
          <Marker
            key={`registered-${mechanic.id}`}
            position={[
              mechanic.latitude,
              mechanic.longitude
            ]}
          >
            <Popup>
              <strong>
                {mechanic.garageName ||
                  mechanic.mechanicName ||
                  'Registered Garage'}
              </strong>

              <br />

              {mechanic.address || 'Address not provided'}

              {mechanic.mechanicName && (
                <p>Mechanic: {mechanic.mechanicName}</p>
              )}

              {mechanic.phone && (
                <p>
                  <a href={`tel:${mechanic.phone}`}>
                    📞 {mechanic.phone}
                  </a>
                </p>
              )}

              {mechanic.vehicleTypes?.length > 0 && (
                <p>
                  Repairs: {mechanic.vehicleTypes.join(', ')}
                </p>
              )}

              {typeof mechanic.distance === 'number' && (
                <p>{mechanic.distance.toFixed(2)} km away</p>
              )}

              <strong>Registered on GarageFinder</strong>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  )
}

export default MapComponent