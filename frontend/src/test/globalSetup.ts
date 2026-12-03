// The mock server checks dates in UTC and the app takes the device zone: pin the zone of the test processes, or the
// tests fail between local midnight and the UTC midnight (the date is already tomorrow for the app, not for the mock).
export default function setup() {
  process.env.TZ = 'UTC'
}
