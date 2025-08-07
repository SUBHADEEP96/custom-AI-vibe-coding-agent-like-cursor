import dotenv from "dotenv";
dotenv.config();

export function getWeatherInfo(cityName) {
  const apiKey = process.env.WEATHER_API_KEY;
  const base = process.env.WEATHER_BASE_URL;
  const city = cityName.trim().toLowerCase();
  const url = `${base}?q=${city}&appid=${apiKey}&units=metric`;

  fetch(url)
    .then((response) => {
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      return response.json();
    })
    .then((data) => {
      if (data.cod !== 200) {
        throw new Error(data.message);
      }
      const temperature = data.main.temp;
      console.log(`${temperature} degree C`);
    })
    .catch((error) => {
      console.error("Error fetching weather data:", error);
      console.log("Unable to fetch weather data at the moment.");
    });
}
getWeatherInfo("Kolkata"); // Example usage
