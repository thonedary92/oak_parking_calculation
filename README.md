# Oakland Airport Parking Calculator

Compare Oakland Airport (OAK) parking costs with Uber and Lyft ride-sharing options to find the best value for your trip.

## Features

- Real-time zip code lookup with distance calculation
- Compare all OAK parking lots (Premier, Hourly, Daily, Economy)
- Uber and Lyft cost estimates (round trip)
- Smart recommendations for best value
- Direct booking link to Oakland Airport

## Analytics Tracking

This app uses **Vercel Web Analytics** to track:
- Every zipcode search with full trip details
- Distance and drive time calculations
- All parking costs and rideshare prices
- Booking button clicks
- Most searched zipcodes and locations

### View Your Analytics

1. Deploy your app to Vercel
2. Go to your Vercel dashboard
3. Navigate to Analytics tab
4. View real-time data on zipcode searches and user behavior

### Track Custom Events

The app tracks two main events:
- `zipcode_search` - Captures all search data and calculation results
- `booking_click` - Tracks when users click to book parking

## Getting Started

\`\`\`bash
npm install
npm run dev
\`\`\`

Open [http://localhost:3000](http://localhost:3000)

## Deploy to Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new)

Analytics will be automatically enabled after deployment!

## Customize for Other Airports

To adapt this calculator for other airports:

1. Update airport coordinates in `components/oak-parking-calculator.tsx`:
\`\`\`tsx
const AIRPORT_LAT = 37.719
const AIRPORT_LON = -122.2196
\`\`\`

2. Update parking lot rates in `lotRates` object
3. Update booking link in promotional banner
4. Update metadata in `app/layout.tsx`

## License

MIT
