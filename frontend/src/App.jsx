import { useState } from 'react'
import './App.css'
import MapComponent from './MapComponent'
import {
  findNearbyGarages,
  fetchRegisteredMechanics,
  getGarageContact,
  registerMechanic
} from './garageService'

const VEHICLE_TYPES = ['Bike', 'Car', 'Auto', 'Truck', 'Bus']
const RADII = [5, 10, 15, 20]

function App() {
  const [location, setLocation] = useState(null)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  const [radiusKm, setRadiusKm] = useState(5)
  const [travellerVehicle, setTravellerVehicle] = useState('Bike')

  const [garages, setGarages] = useState([])
  const [registeredMechanics, setRegisteredMechanics] = useState([])

  const [contacts, setContacts] = useState({})
  const [contactLoading, setContactLoading] = useState({})
  const [contactErrors, setContactErrors] = useState({})

  const [registrationMessage, setRegistrationMessage] = useState('')
  const [registrationLoading, setRegistrationLoading] = useState(false)

  const [mechanicForm, setMechanicForm] = useState({
    mechanicName: '',
    garageName: '',
    phone: '',
    address: '',
    services: '',
    vehicleTypes: []
  })

  // Search Google garages and registered mechanics independently.
  // If one service fails, the other can still display its results.
  async function searchNearby(latitude, longitude, radius, vehicle) {
    setLoading(true)
    setMessage(`Searching within ${radius} km...`)

    const [garageResult, mechanicResult] = await Promise.allSettled([
      findNearbyGarages(latitude, longitude, radius),
      fetchRegisteredMechanics(latitude, longitude, radius, vehicle)
    ])

    let garageCount = 0
    let mechanicCount = 0
    const errors = []

    if (garageResult.status === 'fulfilled') {
      const foundGarages = garageResult.value.garages || []
      setGarages(foundGarages)
      garageCount = foundGarages.length
    } else {
      setGarages([])
      errors.push('Google garage search failed')
      console.error('Google garage search:', garageResult.reason)
    }

    if (mechanicResult.status === 'fulfilled') {
      const foundMechanics = mechanicResult.value || []
      setRegisteredMechanics(foundMechanics)
      mechanicCount = foundMechanics.length
    } else {
      setRegisteredMechanics([])
      errors.push('Registered mechanic search failed')
      console.error('Registered mechanic search:', mechanicResult.reason)
    }

    if (errors.length === 0) {
      setMessage(
        `Found ${mechanicCount} registered mechanics and ${garageCount} nearby garages within ${radius} km.`
      )
    } else {
      setMessage(
        `${errors.join(' and ')}. Some results may still be available.`
      )
    }

    setLoading(false)
  }

  function findMyLocation() {
    if (!navigator.geolocation) {
      setMessage('Location is not supported by your browser.')
      return
    }

    setLoading(true)
    setMessage('Detecting your location...')

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const latitude = position.coords.latitude
        const longitude = position.coords.longitude

        const detectedLocation = { latitude, longitude }
        setLocation(detectedLocation)

        console.log('Latitude:', latitude)
        console.log('Longitude:', longitude)
        console.log('Accuracy:', position.coords.accuracy, 'meters')

        await searchNearby(
          latitude,
          longitude,
          radiusKm,
          travellerVehicle
        )
      },
      (error) => {
        console.error('Location error:', error)

        setMessage(
          error.code === 1
            ? 'Location permission denied. Please allow location access in your browser.'
            : 'Unable to detect your location. Please try again.'
        )

        setLoading(false)
      },
      {
        enableHighAccuracy: true,
        timeout: 30000,
        maximumAge: 0
      }
    )
  }

  function handleRadiusChange(radius) {
    setRadiusKm(radius)

    if (location) {
      searchNearby(
        location.latitude,
        location.longitude,
        radius,
        travellerVehicle
      )
    } else {
      setMessage(`Search radius set to ${radius} km. Detect your location to search.`)
    }
  }

  function handleVehicleChange(vehicle) {
    setTravellerVehicle(vehicle)

    if (location) {
      searchNearby(
        location.latitude,
        location.longitude,
        radiusKm,
        vehicle
      )
    }
  }

  async function showGarageContact(garage) {
    setContactLoading(previous => ({
      ...previous,
      [garage.id]: true
    }))

    setContactErrors(previous => ({
      ...previous,
      [garage.id]: ''
    }))

    try {
      const phone = await getGarageContact(garage.id)

      setContacts(previous => ({
        ...previous,
        [garage.id]: phone || null
      }))
    } catch (error) {
      setContactErrors(previous => ({
        ...previous,
        [garage.id]: error.message || 'Unable to get phone number.'
      }))
    } finally {
      setContactLoading(previous => ({
        ...previous,
        [garage.id]: false
      }))
    }
  }

  async function handleMechanicRegistration(event) {
    event.preventDefault()

    if (!location) {
      setRegistrationMessage('Please detect your location first.')
      return
    }

    if (mechanicForm.vehicleTypes.length === 0) {
      setRegistrationMessage('Please select at least one vehicle type.')
      return
    }

    setRegistrationLoading(true)
    setRegistrationMessage('')

    try {
      const result = await registerMechanic({
        ...mechanicForm,
        latitude: location.latitude,
        longitude: location.longitude
      })

      setRegistrationMessage(
        result.message || 'Garage registered successfully!'
      )

      setMechanicForm({
        mechanicName: '',
        garageName: '',
        phone: '',
        address: '',
        services: '',
        vehicleTypes: []
      })

      // Refresh the registered mechanics after successful registration.
      await searchNearby(
        location.latitude,
        location.longitude,
        radiusKm,
        travellerVehicle
      )
    } catch (error) {
      setRegistrationMessage(
        error.message || 'Registration failed. Please try again.'
      )
    } finally {
      setRegistrationLoading(false)
    }
  }

  const nearbyResults = [
    ...registeredMechanics.map(mechanic => ({
      ...mechanic,
      resultType: 'registered',
      displayName: mechanic.garageName || mechanic.mechanicName || 'Registered Garage',
      displayAddress: mechanic.address || 'Address not provided'
    })),
    ...garages.map(garage => ({
      ...garage,
      resultType: 'google',
      displayName: garage.name,
      displayAddress: garage.address || 'Address not available'
    }))
  ].sort((a, b) => (a.distance || 0) - (b.distance || 0))

  function updateMechanicField(field, value) {
    setMechanicForm(previous => ({
      ...previous,
      [field]: value
    }))
  }

  function toggleVehicle(vehicle) {
    setMechanicForm(previous => ({
      ...previous,
      vehicleTypes: previous.vehicleTypes.includes(vehicle)
        ? previous.vehicleTypes.filter(item => item !== vehicle)
        : [...previous.vehicleTypes, vehicle]
    }))
  }

  return (
    <div className="app">
      <nav className="navbar">
        <a href="#home" className="logo">
          🔧 Garage<span>Finder</span>
        </a>

        <div className="nav-links">
          <a href="#home">Home</a>
          <a href="#nearby-mechanics">Find Mechanics</a>
          <a href="#about">About</a>
          <a href="#contact">Contact</a>
        </div>

        <a href="#mechanic-registration" className="login-btn">
          Register Garage
        </a>
      </nav>

      <section className="hero" id="home">
        <div className="hero-content">
          <span className="tag">YOUR ROADSIDE ASSISTANCE PARTNER</span>

          <h1>
            Vehicle Trouble
            <br />
            on the <span>Road?</span>
          </h1>

          <p>
            Don't let a breakdown stop your journey.
            Find nearby mechanics and get help wherever
            the road takes you.
          </p>

          <button
            className="primary-btn"
            onClick={findMyLocation}
            disabled={loading}
          >
            {loading ? 'Searching...' : '📍 Find My Location'}
          </button>

          <div className="trust-text">
            Your Journey. Our Support.
          </div>
        </div>

        <div className="hero-visual">
          <div className="glow"></div>
          <div className="car-icon">🚙</div>
          <div className="road-line"></div>

          <div className="floating-card">
            <div className="location-icon">📍</div>
            <div>
              <strong>Need roadside help?</strong>
              <p>Nearby assistance is just a search away.</p>
            </div>
          </div>

          <div className="floating-tool">🔧</div>
        </div>
      </section>

      <section className="location-section" id="location-search">
        <h2>Find Mechanics Near You</h2>
        <p>Detect your location to discover nearby garages and mechanics.</p>

        <button
          className="primary-btn"
          onClick={findMyLocation}
          disabled={loading}
        >
          {loading ? 'Searching...' : 'Detect My Location'}
        </button>

        {message && (
          <p className="location-message" aria-live="polite">
            {message}
          </p>
        )}

        {location && (
          <>
            <div className="coordinates">
              <h3>Your Current Location</h3>
              <p>Latitude: {location.latitude.toFixed(6)}</p>
              <p>Longitude: {location.longitude.toFixed(6)}</p>
            </div>

            

            <div className="map-section">
              <h3>Nearby Location Map</h3>
              <MapComponent
                location={location}
                garages={garages}
                mechanics={registeredMechanics}
              />
            </div>
          </>
        )}
      </section>

      <section
        className="nearby-mechanics-section"
        id="nearby-mechanics"
      >
        <div className="section-heading">
          <span>AVAILABLE HELP NEAR YOU</span>
          <h2>Nearby Mechanics</h2>
          <p>Results are sorted from nearest to farthest.</p>
        </div>

        <div className="traveller-vehicle-selection">
          <label htmlFor="traveller-vehicle">
            **Select your vehicle**
          </label>

          <select
            id="traveller-vehicle"
            value={travellerVehicle}
            onChange={event => handleVehicleChange(event.target.value)}
          >
            {VEHICLE_TYPES.map(vehicle => (
              <option key={vehicle} value={vehicle}>
                {vehicle}
              </option>
            ))}
          </select>
        </div>


        {loading && (
          <p className="location-message">Updating nearby results...</p>
        )}

        {!location ? (
          <p>Detect your location to find nearby mechanics.</p>
        ) : nearbyResults.length === 0 && !loading ? (
          <p>
            No mechanics or garages were found within {radiusKm} km.
            Try increasing the search distance.
          </p>
        ) : (
          <div className="mechanic-list">
            {nearbyResults.map((item, index) => {
              const isRegistered = item.resultType === 'registered'
              const phone = isRegistered ? item.phone : contacts[item.id]

              return (
                <div className="mechanic-card" key={`${item.resultType}-${item.id}`}>
                  <div className="mechanic-card-info">
                    <span className="mechanic-number">
                      {index + 1}
                    </span>

                    <div>
                      <h3>{item.displayName}</h3>
                      <p>{item.displayAddress}</p>

                      <p>
                        📍 {(item.distance || 0).toFixed(2)} km away
                      </p>

                      <span className="garage-source">
                        {isRegistered ? 'Registered on GarageFinder' : 'Google Places result'}
                      </span>

                      {isRegistered && item.mechanicName && (
                        <p>Mechanic: {item.mechanicName}</p>
                      )}

                      {isRegistered && item.vehicleTypes?.length > 0 && (
                        <p>Repairs: {item.vehicleTypes.join(', ')}</p>
                      )}

                      {item.services && (
                        <p>Services: {item.services}</p>
                      )}

                      {phone && (
                        <p className="mechanic-phone">{phone}</p>
                      )}

                      {!isRegistered && contactErrors[item.id] && (
                        <p className="contact-error">
                          {contactErrors[item.id]}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mechanic-actions">
                    {isRegistered ? (
                      item.phone ? (
                        <a
                          className="call-btn"
                          href={`tel:${item.phone}`}
                        >
                          📞 Call
                        </a>
                      ) : (
                        <span>Phone number unavailable</span>
                      )
                    ) : phone ? (
                      <a
                        className="call-btn"
                        href={`tel:${phone}`}
                      >
                        📞 Call
                      </a>
                    ) : (
                      <button
                        className="contact-btn"
                        onClick={() => showGarageContact(item)}
                        disabled={contactLoading[item.id]}
                      >
                        {contactLoading[item.id]
                          ? 'Loading...'
                          : 'Show Phone Number'}
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <section className="quick-features" id="about">
        <div className="section-heading">
          <span>WHAT WE OFFER</span>
          <h2>Help is closer than you think.</h2>
          <p>Everything you need when your vehicle needs attention.</p>
        </div>

        <div className="feature-grid">
          <div className="feature-card">
            <div className="feature-icon">📍</div>
            <h3>Find Nearby</h3>
            <p>Discover garages and mechanics around your current location.</p>
            <a href="#location-search">Explore →</a>
          </div>

          <div className="feature-card">
            <div className="feature-icon">🚗</div>
            <h3>Select Vehicle</h3>
            <p>Choose your vehicle to find registered mechanics who support it.</p>
            <a href="#nearby-mechanics">Explore →</a>
          </div>

          <div className="feature-card">
            <div className="feature-icon">📞</div>
            <h3>Contact Mechanic</h3>
            <p>View garage information and connect directly with a mechanic.</p>
            <a href="#nearby-mechanics">Explore →</a>
          </div>
        </div>
      </section>

      <section className="how-section" id="how-it-works">
        <div className="section-heading">
          <span>SIMPLE PROCESS</span>
          <h2>How GarageFinder Works</h2>
          <p>Three simple steps to get roadside assistance.</p>
        </div>

        <div className="steps-grid">
          <div className="step-card">
            <div className="step-number">01</div>
            <div className="step-icon">📍</div>
            <h3>Share Location</h3>
            <p>Share your location to discover nearby garages.</p>
          </div>

          <div className="step-card">
            <div className="step-number">02</div>
            <div className="step-icon">🔍</div>
            <h3>Find a Mechanic</h3>
            <p>Explore available mechanics and garage details.</p>
          </div>

          <div className="step-card">
            <div className="step-number">03</div>
            <div className="step-icon">🛠️</div>
            <h3>Get Assistance</h3>
            <p>Contact a suitable mechanic and get help.</p>
          </div>
        </div>
      </section>

      <section className="mechanic-section" id="mechanic">
        <div>
          <span className="tag">FOR GARAGE OWNERS</span>
          <h2>Are you a mechanic?</h2>
          <p>
            Join GarageFinder and help travellers find your garage
            when they need assistance.
          </p>
        </div>

        <a href="#mechanic-registration" className="secondary-btn">
          Join as a Mechanic →
        </a>
      </section>

      <section
        className="mechanic-registration-section"
        id="mechanic-registration"
      >
        <div className="section-heading">
          <span>JOIN GARAGEFINDER</span>
          <h2>Register Your Garage</h2>
          <p>Let nearby travellers find your garage when they need help.</p>
        </div>

        <form
          className="mechanic-registration-form"
          onSubmit={handleMechanicRegistration}
        >
          <input
            type="text"
            placeholder="Your name"
            required
            value={mechanicForm.mechanicName}
            onChange={event =>
              updateMechanicField('mechanicName', event.target.value)
            }
          />

          <input
            type="text"
            placeholder="Garage name"
            value={mechanicForm.garageName}
            onChange={event =>
              updateMechanicField('garageName', event.target.value)
            }
          />

          <input
            type="tel"
            placeholder="Phone number"
            required
            value={mechanicForm.phone}
            onChange={event =>
              updateMechanicField('phone', event.target.value)
            }
          />

          <input
            type="text"
            placeholder="Garage address"
            value={mechanicForm.address}
            onChange={event =>
              updateMechanicField('address', event.target.value)
            }
          />

          <div className="vehicle-selection">
            <h3>Which vehicles do you repair?</h3>

            {VEHICLE_TYPES.map(vehicle => (
              <label key={vehicle}>
                <input
                  type="checkbox"
                  checked={mechanicForm.vehicleTypes.includes(vehicle)}
                  onChange={() => toggleVehicle(vehicle)}
                />
                {vehicle}
              </label>
            ))}
          </div>

          <textarea
            placeholder="Services offered (e.g. puncture repair, bike service)"
            value={mechanicForm.services}
            onChange={event =>
              updateMechanicField('services', event.target.value)
            }
          />

          <p>
            Your current detected location will be saved as your garage
            location. Detect your location while you are at your garage
            before registering.
          </p>

          <button type="submit" disabled={registrationLoading}>
            {registrationLoading ? 'Registering...' : 'Register Garage'}
          </button>

          {registrationMessage && (
            <p aria-live="polite">{registrationMessage}</p>
          )}
        </form>
      </section>

      <footer id="contact">
        <a href="#home" className="logo">
          🔧 Garage<span>Finder</span>
        </a>
        <p>Your Journey. Our Support.</p>
        <p className="copyright">
          © 2026 GarageFinder. All rights reserved.
        </p>
      </footer>
    </div>
  )
}

export default App