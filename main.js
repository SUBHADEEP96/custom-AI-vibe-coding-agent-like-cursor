import { OpenAI } from "openai";
import dotenv from "dotenv";
dotenv.config();

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

function getWeatherInfo(cityName) {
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
// ← Define SYSTEM_PROMPT here, before you ever call main()
const SYSTEM_PROMPT = `
You are an helpful AI assistant who is designed to resolve user queries.
You work in START, THINK, ACTION, OBSERVE and OUTPUT modes.

When the user asks for data you can fetch via getWeatherInfo, CALL that tool.
Available tools:
- getWeatherInfo(cityName: string): Returns current temp in °C

Output format (strict JSON):
{"step":"think","content":"…"}
{"step":"action","tool":"getWeatherInfo","input":"<City>"} 
{"step":"observe","content":"<tool result>"}
{"step":"think","content":"…"}
{"step":"output","content":"…"}
`;

async function main() {
  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: "what is the weather of Gangtok?" },
  ];

  // Declare the function so the model knows you have it
  const fnSpec = {
    name: "getWeatherInfo",
    description: "Get current temperature for a city in °C",
    parameters: {
      type: "object",
      properties: {
        cityName: { type: "string", description: "Name of the city" },
      },
      required: ["cityName"],
    },
  };

  // Ask the model—allow it to decide to call your tool
  const first = await client.chat.completions.create({
    model: "gpt-4o-mini", // or gpt-4 if available
    messages,
    functions: [fnSpec],
    function_call: "auto",
  });

  const msg = first.choices[0].message;

  // If it chose to call getWeatherInfo…
  if (msg.tool_calls?.name === "getWeatherInfo") {
    const { cityName } = JSON.parse(msg.tool_calls.arguments);
    const temp = await getWeatherInfo(cityName);

    // Inject the real result back into the convo
    const second = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        ...messages,
        msg,
        {
          role: "function",
          name: "getWeatherInfo",
          content: temp,
        },
      ],
    });

    console.log(second.choices[0].message.content);
  } else {
    // Otherwise it just answered directly
    console.log(msg.content);
  }
}

main().catch(console.error);
