"use client"

import { useState } from "react"
import { MapPin, Calendar, Clock, DollarSign, Car, Users } from "lucide-react"
import { track } from "@vercel/analytics"
import { analytics } from "@/lib/firebase"
import { logEvent } from "firebase/analytics"

export default function OAKParkingCalculator() {
  const [zipCode, setZipCode] = useState("")
  const [entryDate, setEntryDate] = useState("")
  const [entryTime, setEntryTime] = useState("")
  const [exitDate, setExitDate] = useState("")
  const [exitTime, setExitTime] = useState("")
  const [city, setCity] = useState("")
  const [state, setState] = useState("")
  const [distance, setDistance] = useState(0)
  const [driveTime, setDriveTime] = useState(0)
  const [results, setResults] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  // Oakland Airport coordinates
  const OAK_LAT = 37.719
  const OAK_LON = -122.2196

  // Parking lot rates
  const lotRates = {
    Premier: { rate: 5, unit: "30min", maxDaily: 40, maxHours: 2, color: "bg-yellow-50 border-yellow-500" },
    Hourly: { rate: 4, unit: "30min", maxDaily: 36, maxHours: null, color: "bg-purple-100 border-purple-500" },
    Daily: { rate: 4, unit: "30min", maxDaily: 26, maxHours: 2, color: "bg-red-50 border-red-500" },
    Economy: { rate: 3, unit: "30min", maxDaily: 18, maxHours: 2, color: "bg-green-50 border-green-500" },
  }

  // Haversine formula to calculate distance
  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 3959 // Earth's radius in miles
    const dLat = ((lat2 - lat1) * Math.PI) / 180
    const dLon = ((lon2 - lon1) * Math.PI) / 180

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2)

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    const straightLine = R * c
    const roadDistance = straightLine * 1.25

    return Math.round(roadDistance)
  }

  // Estimate drive time (40 mph average)
  const estimateDriveTime = (miles: number) => {
    return Math.round(miles * 1.5)
  }

  // Calculate ride costs for one-way
  const calculateRideCost = (miles: number) => {
    if (!miles) return { uber: 0, lyft: 0 }

    const uberBase = 2.2
    const uberBooking = 2.75
    const uberPerMile = 1.58
    const uberPerMin = 0.31

    const lyftBase = 2.0
    const lyftBooking = 2.5
    const lyftPerMile = 1.48
    const lyftPerMin = 0.29

    const estimatedMinutes = miles * 1.5

    const uberCost = uberBase + uberBooking + miles * uberPerMile + estimatedMinutes * uberPerMin
    const lyftCost = lyftBase + lyftBooking + miles * lyftPerMile + estimatedMinutes * lyftPerMin

    return { uber: uberCost, lyft: lyftCost }
  }

  // Calculate parking fee for a specific lot
  const calculateParkingFee = (lotName: string, entry: Date, exit: Date) => {
    const diffMs = exit.getTime() - entry.getTime()
    const diffMinutes = Math.floor(diffMs / (1000 * 60))
    const diffHours = diffMs / (1000 * 60 * 60)

    if (diffMinutes < 8) {
      return 0
    }

    const lot = lotRates[lotName as keyof typeof lotRates]
    const thirtyMinBlocks = Math.ceil(diffMinutes / 30)
    let fee = 0

    if (lot.maxHours && diffHours <= lot.maxHours) {
      fee = thirtyMinBlocks * lot.rate
    } else if (lot.maxHours && diffHours > lot.maxHours) {
      const fullDays = Math.ceil(diffHours / 24)
      fee = fullDays * lot.maxDaily
    } else {
      const daysCount = Math.ceil(diffHours / 24)
      fee = Math.min(thirtyMinBlocks * lot.rate, daysCount * lot.maxDaily)
    }

    return fee
  }

  // Fetch zip code data
  const fetchZipData = async (zip: string) => {
    try {
      const response = await fetch(`https://api.zippopotam.us/us/${zip}`)
      if (!response.ok) return null

      const data = await response.json()
      if (data.places && data.places.length > 0) {
        const place = data.places[0]
        return {
          city: place["place name"],
          state: place["state abbreviation"],
          latitude: Number.parseFloat(place["latitude"]),
          longitude: Number.parseFloat(place["longitude"]),
        }
      }
      return null
    } catch (error) {
      return null
    }
  }

  const handleCalculate = async () => {
    if (!zipCode || !entryDate || !entryTime || !exitDate || !exitTime) {
      alert("Please fill in all fields")
      return
    }

    setLoading(true)

    // Fetch zip code data
    const zipData = await fetchZipData(zipCode)

    if (!zipData) {
      alert("Zip code not found")
      setLoading(false)
      return
    }

    setCity(zipData.city)
    setState(zipData.state)

    // Calculate distance and drive time
    const miles = calculateDistance(OAK_LAT, OAK_LON, zipData.latitude, zipData.longitude)
    const driveTimeMin = estimateDriveTime(miles)
    setDistance(miles)
    setDriveTime(driveTimeMin)

    // Calculate ride costs (two-way)
    const oneWayCosts = calculateRideCost(miles)
    const twoWayUber = oneWayCosts.uber * 2
    const twoWayLyft = oneWayCosts.lyft * 2

    // Calculate parking fees for all lots
    const entry = new Date(`${entryDate}T${entryTime}`)
    const exit = new Date(`${exitDate}T${exitTime}`)

    const parkingFees = {
      Premier: calculateParkingFee("Premier", entry, exit),
      Hourly: calculateParkingFee("Hourly", entry, exit),
      Daily: calculateParkingFee("Daily", entry, exit),
      Economy: calculateParkingFee("Economy", entry, exit),
    }

    const eventData = {
      zipcode: zipCode,
      city: zipData.city,
      state: zipData.state,
      distance_miles: miles,
      drive_time_minutes: driveTimeMin,
      entry_date: entryDate,
      entry_time: entryTime,
      exit_date: exitDate,
      exit_time: exitTime,
      trip_duration_hours: ((exit.getTime() - entry.getTime()) / (1000 * 60 * 60)).toFixed(1),
      premier_cost: parkingFees.Premier.toFixed(2),
      hourly_cost: parkingFees.Hourly.toFixed(2),
      daily_cost: parkingFees.Daily.toFixed(2),
      economy_cost: parkingFees.Economy.toFixed(2),
      uber_roundtrip: twoWayUber.toFixed(2),
      lyft_roundtrip: twoWayLyft.toFixed(2),
      cheapest_option:
        Math.min(...Object.values(parkingFees), twoWayUber, twoWayLyft) === Math.min(...Object.values(parkingFees))
          ? "parking"
          : "rideshare",
    }

    // Track with Vercel Analytics
    track("zipcode_search", eventData)

    // Track with Firebase Analytics
    if (analytics) {
      logEvent(analytics, "zipcode_search", eventData)
    }

    setResults({
      parkingFees,
      rideCosts: {
        uberOneWay: oneWayCosts.uber,
        uberTwoWay: twoWayUber,
        lyftOneWay: oneWayCosts.lyft,
        lyftTwoWay: twoWayLyft,
      },
      duration: {
        days: Math.floor((exit.getTime() - entry.getTime()) / (1000 * 60 * 60 * 24)),
        hours: ((exit.getTime() - entry.getTime()) / (1000 * 60 * 60)).toFixed(1),
      },
    })

    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-xl shadow-2xl overflow-hidden mb-6">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white p-6 md:p-8">
            <h1 className="text-3xl md:text-4xl font-bold mb-2">Oakland Airport Parking vs Ride Calculator</h1>
            <p className="text-blue-100 text-lg">
              Compare parking costs with Uber/Lyft to find the best option for your trip
            </p>
          </div>

          {/* Input Form */}
          <div className="p-6 md:p-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Zip Code */}
              <div className="md:col-span-2">
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  <MapPin className="inline mr-2" size={18} />
                  Your Zip Code
                </label>
                <input
                  type="text"
                  value={zipCode}
                  onChange={(e) => setZipCode(e.target.value.replace(/[^0-9]/g, "").substring(0, 5))}
                  placeholder="94526"
                  className="w-full p-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all"
                  maxLength={5}
                />
              </div>

              {/* Entry Date/Time */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  <Calendar className="inline mr-2" size={18} />
                  Departure Date (Leave Home)
                </label>
                <input
                  type="date"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  className="w-full p-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  <Clock className="inline mr-2" size={18} />
                  Departure Time
                </label>
                <input
                  type="time"
                  value={entryTime}
                  onChange={(e) => setEntryTime(e.target.value)}
                  className="w-full p-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all"
                />
              </div>

              {/* Exit Date/Time */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  <Calendar className="inline mr-2" size={18} />
                  Return Date (Arrive Back)
                </label>
                <input
                  type="date"
                  value={exitDate}
                  onChange={(e) => setExitDate(e.target.value)}
                  className="w-full p-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  <Clock className="inline mr-2" size={18} />
                  Return Time
                </label>
                <input
                  type="time"
                  value={exitTime}
                  onChange={(e) => setExitTime(e.target.value)}
                  className="w-full p-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all"
                />
              </div>

              {/* Calculate Button */}
              <div className="md:col-span-2">
                <button
                  onClick={handleCalculate}
                  disabled={loading}
                  className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-4 rounded-lg font-bold text-lg hover:from-blue-700 hover:to-indigo-700 disabled:from-gray-400 disabled:to-gray-500 transition-all shadow-lg"
                >
                  {loading ? "Calculating..." : "Calculate & Compare"}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Results */}
        {results && (
          <div className="space-y-6">
            {/* Location Info */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h2 className="text-2xl font-bold text-gray-800 mb-4">Trip Details</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center">
                  <div className="text-3xl font-bold text-blue-600">
                    {city}, {state}
                  </div>
                  <div className="text-sm text-gray-600 mt-1">Your Location</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-indigo-600">{distance} mi</div>
                  <div className="text-sm text-gray-600 mt-1">Distance to OAK</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-purple-600">{driveTime} min</div>
                  <div className="text-sm text-gray-600 mt-1">Drive Time</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-pink-600">
                    {results.duration.days}d {results.duration.hours}h
                  </div>
                  <div className="text-sm text-gray-600 mt-1">Trip Duration</div>
                </div>
              </div>
            </div>

            {/* Parking Options */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-2">
                <Car size={28} />
                Parking Options at OAK
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {Object.entries(results.parkingFees).map(([name, fee]) => {
                  const lot = lotRates[name as keyof typeof lotRates]
                  return (
                    <div key={name} className={`${lot.color} border-2 rounded-lg p-5`}>
                      <div className="font-bold text-lg mb-2">{name}</div>
                      <div className="text-3xl font-bold text-gray-800 mb-2">${fee.toFixed(2)}</div>
                      <div className="text-xs text-gray-600">
                        ${lot.rate}/30min
                        <br />
                        Max ${lot.maxDaily}/day
                        <br />
                        <div className="text-xs text-red-600">
                          {name === "Daily" || name === "Economy" ? "Discounts/Coupons available when on booking" : ""}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Ride Options */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-2">
                <Users size={28} />
                Uber & Lyft Costs
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Uber */}
                <div className="border-2 border-gray-200 rounded-lg p-5">
                  <div className="font-bold text-xl mb-4 text-gray-800">Uber</div>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">One-Way</span>
                      <span className="text-2xl font-bold text-green-600">
                        ${results.rideCosts.uberOneWay.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center pt-3 border-t-2 border-gray-200">
                      <span className="text-gray-800 font-semibold">Round Trip</span>
                      <span className="text-3xl font-bold text-green-700">
                        ${results.rideCosts.uberTwoWay.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Lyft */}
                <div className="border-2 border-gray-200 rounded-lg p-5">
                  <div className="font-bold text-xl mb-4 text-gray-800">Lyft</div>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">One-Way</span>
                      <span className="text-2xl font-bold text-purple-600">
                        ${results.rideCosts.lyftOneWay.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center pt-3 border-t-2 border-gray-200">
                      <span className="text-gray-800 font-semibold">Round Trip</span>
                      <span className="text-3xl font-bold text-purple-700">
                        ${results.rideCosts.lyftTwoWay.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Comparison */}
            <div className="bg-gradient-to-r from-green-500 to-emerald-500 rounded-xl shadow-xl p-6 text-white">
              <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
                <DollarSign size={28} />
                Best Value Comparison
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white/20 rounded-lg p-4">
                  <div className="text-sm opacity-90 mb-1">Cheapest Parking</div>
                  <div className="text-2xl font-bold">
                    {Object.entries(results.parkingFees).sort((a, b) => a[1] - b[1])[0][0]}: $
                    {Object.entries(results.parkingFees)
                      .sort((a, b) => a[1] - b[1])[0][1]
                      .toFixed(2)}
                  </div>
                </div>
                <div className="bg-white/20 rounded-lg p-4">
                  <div className="text-sm opacity-90 mb-1">Cheapest Ride (Round Trip)</div>
                  <div className="text-2xl font-bold">
                    {results.rideCosts.lyftTwoWay < results.rideCosts.uberTwoWay ? "Lyft" : "Uber"}: $
                    {Math.min(results.rideCosts.lyftTwoWay, results.rideCosts.uberTwoWay).toFixed(2)}
                  </div>
                </div>
                <div className="bg-white/20 rounded-lg p-4">
                  <div className="text-sm opacity-90 mb-1">Overall Best Value</div>
                  <div className="text-2xl font-bold">
                    {Math.min(
                      ...Object.values(results.parkingFees),
                      results.rideCosts.lyftTwoWay,
                      results.rideCosts.uberTwoWay,
                    ) === Math.min(...Object.values(results.parkingFees))
                      ? `Park: $${Math.min(...Object.values(results.parkingFees)).toFixed(2)}`
                      : `Ride: $${Math.min(results.rideCosts.lyftTwoWay, results.rideCosts.uberTwoWay).toFixed(2)}`}
                  </div>
                </div>
              </div>
            </div>

            {/* Promotional Banner */}
            <div className="bg-gradient-to-r from-orange-500 via-red-500 to-pink-500 rounded-xl shadow-2xl overflow-hidden">
              <a
                // href="https://book.iflyoak.com/book/OAK/Parking?parkingCmd=collectParkingDetails"
                target="_blank"
                rel="noopener noreferrer"
                className="block p-8 md:p-10 text-center hover:scale-[1.02] transition-transform duration-300"
                onClick={() => {
                  const bookingData = {
                    zipcode: zipCode,
                    city: city,
                    state: state,
                    distance_miles: distance,
                  }
                  track("booking_click", bookingData)
                  if (analytics) {
                    console.log('/////',analytics)
                    logEvent(analytics, "booking_click", bookingData)
                  }
                }}
              >
                <div className="flex flex-col items-center gap-4">
                  <div className="bg-[#00093d] rounded-full p-4 shadow-lg">
                    <img
                      src="/images/image.png"
                      alt="Parking Logo"
                      className="w-16 h-16 md:w-20 md:h-20 object-contain"
                    />
                  </div>
                  <div className="text-white">
                    <h3 className="text-3xl md:text-4xl font-bold mb-2 text-balance">Ready to Book Your Parking?</h3>
                    <p className="text-xl md:text-2xl font-semibold mb-3 text-white/90">
                      {/* Get Exclusive Discounts & Reserve Your Spot Now! */}
                    </p>
                    <p className="text-lg text-white/80 mb-4">
                      {/* Book directly with Oakland Airport for the best rates and guaranteed availability */}
                    </p>
                    <div className="inline-flex items-center gap-2 bg-white text-red-600 px-8 py-4 rounded-full font-bold text-lg shadow-lg hover:shadow-xl transition-shadow">
                      <DollarSign size={24} />
                      {/* Book Now & Save */}
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M13 7l5 5m0 0l-5 5m5-5H6"
                        />
                      </svg>
                    </div>
                  </div>
                </div>
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
