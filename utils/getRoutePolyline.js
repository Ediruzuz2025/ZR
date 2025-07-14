export const getRoutePolyline = async (from, to) => {
  const apiKey = 'AIzaSyA2j64TE-eDVL98WHNlQKVMJjT9eogz2K8';
  const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${encodeURIComponent(from)}&destination=${encodeURIComponent(to)}&key=${apiKey}`;

  const response = await fetch(url);
  const data = await response.json();

  if (data.routes.length > 0) {
    return data.routes[0].overview_polyline.points;
  } else {
    console.warn('No route found between', from, 'and', to);
    return null;
  }
};
