/* Offline gazetteer used by /map-route when no API key is set.
   name -> [lat, lon]. Aliases are lower-case keys. */
window.SS = window.SS || {};
SS.GAZETTEER = (function () {
  const raw = {
    // Africa
    "Kinshasa": [-4.32, 15.31], "Lubumbashi": [-11.66, 27.48], "Goma": [-1.68, 29.22],
    "Kisangani": [0.52, 25.19], "Mbuji-Mayi": [-6.15, 23.6], "Kananga": [-5.9, 22.42],
    "Bukavu": [-2.51, 28.86], "Matadi": [-5.82, 13.45], "Kolwezi": [-10.71, 25.47],
    "Mbandaka": [0.05, 18.26], "Kikwit": [-5.04, 18.82], "Bunia": [1.56, 30.25],
    "Brazzaville": [-4.27, 15.28], "Luanda": [-8.84, 13.23], "Kigali": [-1.95, 30.06],
    "Kampala": [0.35, 32.58], "Nairobi": [-1.29, 36.82], "Mombasa": [-4.04, 39.67],
    "Dar es Salaam": [-6.79, 39.21], "Zanzibar": [-6.17, 39.2], "Addis Ababa": [9.03, 38.74],
    "Lusaka": [-15.39, 28.32], "Harare": [-17.83, 31.05], "Johannesburg": [-26.2, 28.05],
    "Cape Town": [-33.92, 18.42], "Durban": [-29.86, 31.02], "Lagos": [6.52, 3.38],
    "Abuja": [9.08, 7.4], "Accra": [5.6, -0.19], "Dakar": [14.72, -17.47],
    "Abidjan": [5.36, -4.01], "Douala": [4.05, 9.7], "Yaounde": [3.87, 11.52],
    "Cairo": [30.04, 31.24], "Casablanca": [33.57, -7.59], "Marrakech": [31.63, -8.0],
    "Tunis": [36.81, 10.18], "Algiers": [36.75, 3.06], "Khartoum": [15.5, 32.56],
    "Antananarivo": [-18.88, 47.51], "Maputo": [-25.97, 32.57], "Windhoek": [-22.56, 17.08],
    "Bujumbura": [-3.38, 29.36], "Juba": [4.85, 31.58], "Libreville": [0.42, 9.47],
    // Europe
    "London": [51.51, -0.13], "Paris": [48.86, 2.35], "Brussels": [50.85, 4.35],
    "Amsterdam": [52.37, 4.9], "Berlin": [52.52, 13.4], "Munich": [48.14, 11.58],
    "Frankfurt": [50.11, 8.68], "Madrid": [40.42, -3.7], "Barcelona": [41.39, 2.17],
    "Lisbon": [38.72, -9.14], "Rome": [41.9, 12.5], "Milan": [45.46, 9.19],
    "Venice": [45.44, 12.32], "Vienna": [48.21, 16.37], "Zurich": [47.38, 8.54],
    "Geneva": [46.2, 6.14], "Prague": [50.08, 14.44], "Warsaw": [52.23, 21.01],
    "Stockholm": [59.33, 18.07], "Oslo": [59.91, 10.75], "Copenhagen": [55.68, 12.57],
    "Helsinki": [60.17, 24.94], "Dublin": [53.35, -6.26], "Edinburgh": [55.95, -3.19],
    "Athens": [37.98, 23.73], "Istanbul": [41.01, 28.98], "Moscow": [55.76, 37.62],
    "Kyiv": [50.45, 30.52], "Budapest": [47.5, 19.04], "Reykjavik": [64.15, -21.94],
    "Marseille": [43.3, 5.37], "Nice": [43.7, 7.27], "Lyon": [45.76, 4.84],
    // Middle East / Asia
    "Dubai": [25.2, 55.27], "Abu Dhabi": [24.45, 54.38], "Doha": [25.29, 51.53],
    "Riyadh": [24.71, 46.68], "Jeddah": [21.49, 39.19], "Mecca": [21.39, 39.86],
    "Tel Aviv": [32.09, 34.78], "Jerusalem": [31.77, 35.21], "Tehran": [35.69, 51.39],
    "Baghdad": [33.31, 44.36], "Karachi": [24.86, 67.0], "Delhi": [28.61, 77.21],
    "New Delhi": [28.61, 77.21], "Mumbai": [19.08, 72.88], "Bangalore": [12.97, 77.59],
    "Kolkata": [22.57, 88.36], "Kathmandu": [27.72, 85.32], "Dhaka": [23.81, 90.41],
    "Bangkok": [13.76, 100.5], "Singapore": [1.35, 103.82], "Kuala Lumpur": [3.14, 101.69],
    "Jakarta": [-6.21, 106.85], "Bali": [-8.34, 115.09], "Manila": [14.6, 120.98],
    "Hanoi": [21.03, 105.85], "Ho Chi Minh City": [10.82, 106.63], "Hong Kong": [22.32, 114.17],
    "Shanghai": [31.23, 121.47], "Beijing": [39.9, 116.41], "Shenzhen": [22.54, 114.06],
    "Taipei": [25.03, 121.57], "Seoul": [37.57, 126.98], "Tokyo": [35.68, 139.69],
    "Osaka": [34.69, 135.5], "Kyoto": [35.01, 135.77], "Ulaanbaatar": [47.89, 106.91],
    "Mount Everest": [27.99, 86.93],
    // Oceania
    "Sydney": [-33.87, 151.21], "Melbourne": [-37.81, 144.96], "Brisbane": [-27.47, 153.03],
    "Perth": [-31.95, 115.86], "Auckland": [-36.85, 174.76], "Wellington": [-41.29, 174.78],
    "Honolulu": [21.31, -157.86], "Fiji": [-17.71, 178.07],
    // Americas
    "New York": [40.71, -74.01], "Boston": [42.36, -71.06], "Washington": [38.91, -77.04],
    "Philadelphia": [39.95, -75.17], "Miami": [25.76, -80.19], "Atlanta": [33.75, -84.39],
    "Chicago": [41.88, -87.63], "Detroit": [42.33, -83.05], "Houston": [29.76, -95.37],
    "Dallas": [32.78, -96.8], "Austin": [30.27, -97.74], "Denver": [39.74, -104.99],
    "Phoenix": [33.45, -112.07], "Las Vegas": [36.17, -115.14], "Los Angeles": [34.05, -118.24],
    "San Diego": [32.72, -117.16], "San Francisco": [37.77, -122.42], "Seattle": [47.61, -122.33],
    "Portland": [45.52, -122.68], "New Orleans": [29.95, -90.07], "Nashville": [36.16, -86.78],
    "Toronto": [43.65, -79.38], "Montreal": [45.5, -73.57], "Vancouver": [49.28, -123.12],
    "Anchorage": [61.22, -149.9], "Mexico City": [19.43, -99.13], "Cancun": [21.16, -86.85],
    "Havana": [23.11, -82.37], "Panama City": [8.98, -79.52], "Bogota": [4.71, -74.07],
    "Lima": [-12.05, -77.04], "Quito": [-0.18, -78.47], "Santiago": [-33.45, -70.67],
    "Buenos Aires": [-34.6, -58.38], "Sao Paulo": [-23.55, -46.63], "Rio de Janeiro": [-22.91, -43.17],
    "Brasilia": [-15.79, -47.88], "Manaus": [-3.12, -60.02], "Caracas": [10.48, -66.9],
    "Galapagos": [-0.95, -90.97], "Ushuaia": [-54.8, -68.3],
    // Poles & landmarks
    "North Pole": [89.9, 0], "South Pole": [-89.9, 0], "Antarctica": [-75, 0],
    "Greenland": [72, -40], "Panama Canal": [9.08, -79.68], "Suez Canal": [30.6, 32.33],
    "Cape of Good Hope": [-34.36, 18.47], "Cape Horn": [-55.98, -67.27], "Strait of Gibraltar": [35.97, -5.5],
    "Sahara": [23.4, 13.0], "Amazon": [-3.4, -62.2]
  };
  const alias = {
    "nyc": "New York", "new york city": "New York", "la": "Los Angeles", "sf": "San Francisco",
    "dc": "Washington", "washington dc": "Washington", "rio": "Rio de Janeiro", "sao paulo": "Sao Paulo",
    "são paulo": "Sao Paulo", "bogotá": "Bogota", "saigon": "Ho Chi Minh City", "bombay": "Mumbai",
    "peking": "Beijing", "kiev": "Kyiv", "yaoundé": "Yaounde", "lubumbashi": "Lubumbashi",
    "elisabethville": "Lubumbashi", "léopoldville": "Kinshasa", "leopoldville": "Kinshasa",
    "stanleyville": "Kisangani", "mbujimayi": "Mbuji-Mayi", "mbuji mayi": "Mbuji-Mayi"
  };
  const index = {};
  Object.keys(raw).forEach(function (k) { index[k.toLowerCase()] = { name: k, lat: raw[k][0], lon: raw[k][1] }; });
  Object.keys(alias).forEach(function (k) { const t = index[alias[k].toLowerCase()]; if (t) index[k] = t; });
  return {
    index: index,
    /* Return places mentioned in text, in order of first appearance. */
    find: function (text) {
      const lower = " " + text.toLowerCase() + " ";
      const hits = [];
      Object.keys(index).sort(function (a, b) { return b.length - a.length; }).forEach(function (key) {
        const re = new RegExp("(^|[^a-zà-ÿ])" + key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?=$|[^a-zà-ÿ])", "g");
        let m;
        while ((m = re.exec(lower))) {
          const pos = m.index + m[1].length;
          const overlaps = hits.some(function (h) { return pos < h.pos + h.len && pos + key.length > h.pos; });
          if (!overlaps) hits.push({ pos: pos, len: key.length, place: index[key] });
        }
      });
      hits.sort(function (a, b) { return a.pos - b.pos; });
      const out = [];
      hits.forEach(function (h) { if (!out.length || out[out.length - 1].name !== h.place.name) out.push(h.place); });
      return out;
    }
  };
})();
