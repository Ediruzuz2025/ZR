import { getDocs, query, where, collection, doc, getDoc } from 'firebase/firestore';
import { getCoordinatesForCity } from './getCoordinatesForCity';
import polyline from '@mapbox/polyline';
import { db } from '../firebase/config';
export const fetchRides = async ({ from, to, showDriverRides, setRides, setLoading }) => {
  try {
    setLoading(true);

    if (!from || !to) return;

    const today = new Date().toISOString().split('T')[0];
    const collectionName = showDriverRides ? 'rides' : 'rideRequests';
    const rideRef = collection(db, collectionName);

    // 🔹 Step 1: Exact match query
    let q = query(rideRef, where('from', '==', from), where('to', '==', to));
    let exactMatchSnapshot = await getDocs(q);

    let useFallbackMatching = exactMatchSnapshot.empty;

    let docsToProcess = useFallbackMatching
      ? (await getDocs(rideRef)).docs
      : exactMatchSnapshot.docs;

    // ✅ Geo helpers (declared at top for reuse)
    const getBearing = (lat1, lon1, lat2, lon2) => {
      const toRad = (deg) => (deg * Math.PI) / 180;
      const toDeg = (rad) => (rad * 180) / Math.PI;
      const y = Math.sin(toRad(lon2 - lon1)) * Math.cos(toRad(lat2));
      const x =
        Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
        Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lon2 - lon1));
      return (toDeg(Math.atan2(y, x)) + 360) % 360;
    };

    const haversine = (lat1, lon1, lat2, lon2) => {
      const toRad = (deg) => (deg * Math.PI) / 180;
      const dLat = toRad(lat2 - lat1);
      const dLon = toRad(lon2 - lon1);
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return 6371 * c;
    };

    const isDirectionAligned = (rideOrigin, rideDest, userBearing) => {
      const rideBearing = getBearing(
        rideOrigin.latitude,
        rideOrigin.longitude,
        rideDest.latitude,
        rideDest.longitude
      );
      const angleDiff = Math.abs(userBearing - rideBearing);
      return angleDiff <= 45 || angleDiff >= 315;
    };

    const fromCoords = await getCoordinatesForCity(from);
    const toCoords = await getCoordinatesForCity(to);
    if (!fromCoords || !toCoords) {
      console.warn('Could not geocode from/to location');
      setRides([]);
      return;
    }

    const userLat = fromCoords.lat;
    const userLng = fromCoords.lng;
    const userBearing = getBearing(userLat, userLng, toCoords.lat, toCoords.lng);
    const radiusInKm = 60;

    const ridePromises = docsToProcess.map(async (docSnap) => {
      const ride = { id: docSnap.id, ...docSnap.data() };
      const dateToCheck = Array.isArray(ride.dates) ? ride.dates[0] : ride.date;
      if (!dateToCheck || dateToCheck < today) return null;

      // ✅ If this was an exact match, skip geofiltering
      if (!useFallbackMatching) {
        const userId = showDriverRides ? ride.driverId : ride.userId;
        const userSnap = await getDoc(doc(db, 'users', userId));
        const user = userSnap.exists() ? userSnap.data() : {};
        return {
          ...ride,
          user,
          rideDate: dateToCheck,
        };
      }

      // Fallback mode (proximity + direction)

      const polylineStr = ride.pathPolyline;
      if (!polylineStr) return null;

      const pathCoords = polyline.decode(polylineStr); // [lat, lng]
      const passesNearUser = pathCoords.some(([lat, lng]) => {
        return haversine(userLat, userLng, lat, lng) <= radiusInKm;
      });
      if (!passesNearUser) return null;

      // Step 1: Try to use stored geopoints
      let originLoc = ride.originLocation?.geopoint;
      let destLoc = ride.destinationLocation?.geopoint;

      // Step 2: Fallback — geocode from/to strings
      if (!originLoc) {
        const fromCoords = await getCoordinatesForCity(ride.from);
        if (!fromCoords) return null;
        originLoc = { latitude: fromCoords.lat, longitude: fromCoords.lng };
      }

      if (!destLoc) {
        const toCoords = await getCoordinatesForCity(ride.to);
        if (!toCoords) return null;
        destLoc = { latitude: toCoords.lat, longitude: toCoords.lng };
      }

      if (!isDirectionAligned(originLoc, destLoc, userBearing)) return null;

      const userId = showDriverRides ? ride.driverId : ride.userId;
      const userSnap = await getDoc(doc(db, 'users', userId));
      const user = userSnap.exists() ? userSnap.data() : {};

      return {
        ...ride,
        user,
        rideDate: dateToCheck,
      };
    });

    const filteredRides = (await Promise.all(ridePromises)).filter(Boolean);
    const sortedRides = filteredRides.sort(
      (a, b) => new Date(a.rideDate) - new Date(b.rideDate)
    );

    setRides(sortedRides);
  } catch (error) {
    console.error('Error fetching rides:', error);
    alert('Something went wrong while searching.');
  } finally {
    setLoading(false);
  }
};