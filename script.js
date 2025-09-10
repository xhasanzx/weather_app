const openweather_api_key = "821359f4c9365a0fe05b03f1307195e5";
const rapid_api_key = "33dabef9c2msh48b9d8456c08bf2p1383edjsn9943decf295b";

function capitalizeWords(str) {
  return str
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

async function getNearbyCities(country = "EG") {
  const response = await fetch(
    `https://wft-geo-db.p.rapidapi.com/v1/geo/countries/${country}/regions`,
    {
      method: "GET",
      headers: {
        "X-RapidAPI-Key": rapid_api_key,
        "X-RapidAPI-Host": "wft-geo-db.p.rapidapi.com",
      },
    }
  );

  const data = await response.json();

  // extract region names
  let cities = data.data.map((region) => region.name);
  cities = cities.map((name) => {
    let parts = name.split(" ");
    parts.pop(); // remove last element
    return parts.join(" ");
  });

  // fetch weather for each city (in parallel)
  let citiesWeather = await Promise.all(
    cities.map(async (city) => {
      const weather = await getWeatherByName(city);
      return { city, temp: weather.main?.temp ?? "N/A" };
    })
  );

  // convert to hash { city: temp }
  let citiesTemp = citiesWeather.reduce((acc, { city, temp }) => {
    acc[city] = temp;
    return acc;
  }, {});

  return citiesTemp;
}

async function getCoordinates() {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;
        resolve({ latitude, longitude });
      },
      (error) => {
        reject(error);
      }
    );
  });
}

async function getCityName(lat, lon) {
  const response = await fetch(
    `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`
  );
  const data = await response.json();
  const city = data.address.city;
  return city;
}

async function getWeatherByCoordinates(lat, lon) {
  const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${openweather_api_key}&units=metric`;
  const response = await fetch(url);
  return await response.json();
}

async function getWeatherByName(city) {
  const url = `https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${openweather_api_key}&units=metric`;
  const response = await fetch(url);
  return await response.json();
}

async function onSearch() {
  try {
    document.getElementById("cityDegree").innerText = "Loading...";

    let cityName = document.getElementById("cityInput").value;
    if (!cityName) {
      alert("Please enter a city name");
      return;
    }
    cityName = capitalizeWords(cityName);

    let weatherData = await getWeatherByName(cityName);
    let cityDegree = Math.round(weatherData.main.temp);

    if (cityDegree) {
      document.getElementById(
        "cityDegree"
      ).innerText = `${cityName}, ${cityDegree} °C`;
    } else {
      alert(`Could not fetch temperature for ${cityName}`);
    }
  } catch (error) {
    console.error("Error fetching weather data:", error);
    alert(`Error fetching weather data for ${cityName}`);
  }
}

async function main() {
  document.getElementById("cityInput").value = "";

  if (localStorage.getItem("city") && localStorage.getItem("temperature")) {
    document.getElementById("cityDegree").innerText = `${localStorage.getItem(
      "city"
    )}, ${localStorage.getItem("temperature")} °C`;
  } else {
    document.getElementById("cityDegree").innerText = "Loading...";
  }

  if (localStorage.getItem("nearbyCities")) {
    if (document.getElementById("citiesList").children.length === 0) {
      let nearbyCities = JSON.parse(localStorage.getItem("nearbyCities"));

      Object.entries(nearbyCities).forEach(([city, temp]) => {
        let option = document.createElement("li");
        option.value = city;
        option.textContent = `${city}, ${Math.round(temp)}°C`;
        document.getElementById("citiesList").appendChild(option);
      });
    }
  }

  try {
    let { longitude, latitude } = await getCoordinates();
    let weatherData = await getWeatherByCoordinates(latitude, longitude);
    let cityName = await getCityName(latitude, longitude);
    cityName = capitalizeWords(cityName);
    let cityDegree = Math.round(weatherData.main.temp);

    if (cityName && cityDegree) {
      localStorage.setItem("city", cityName);
      localStorage.setItem("temperature", cityDegree);

      document.getElementById(
        "cityDegree"
      ).innerText = `${cityName}, ${cityDegree} °C`;
    }

    let nearbyCities = await getNearbyCities(weatherData.sys.country);
    localStorage.removeItem("nearbyCities");
    localStorage.setItem("nearbyCities", JSON.stringify(Object(nearbyCities)));

    if (document.getElementById("citiesList").children.length === 0) {
      Object.entries(nearbyCities).forEach(([city, temp]) => {
        let option = document.createElement("li");
        option.value = city;
        option.textContent = `${city}, ${Math.round(temp)}°C`;
        document.getElementById("citiesList").appendChild(option);
      });
    }
  } catch (error) {
    console.error("Error fetching location or weather data:", error);
  }
}

main();
