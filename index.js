import { OpenAI } from "openai";
import dotenv from "dotenv";
import { exec } from "node:child_process";
import { getWeatherInfo } from "./check.js";
dotenv.config();

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

function execCommand(command) {
  return new Promise((resolve, reject) => {
    exec(command, (error, stdout, stderr) => {
      if (error) {
        reject(`Error: ${error.message}`);
      }
      resolve(`stdout: ${stdout}, stderr: ${stderr}`);
    });
  });
}

const TOOLS_MAP = {
  getWeatherInfo: getWeatherInfo,
  execCommand: execCommand,
};
const SYSTEM_PROMPT = `
You are an helpful AI assistant who is designed to resolve user query.
You work on START, THINK, ACTION, OBSERVE and OUTPUT Mode.

In the START phase, user gives a query to you.
Then, you think how to resolve that query atleast 3-4 times and make sure that all is clear.
If there is a need to call a tool, you call an ACTION event with tool and input parameters.
If there is an action call, wait for the OBSERVE that is output of the tool.
Based on the OBSERVE from previous step, you either ouput or repeat the loop.

Rules:
- Always wait for next step
- Always output a single step and wait for the next step.
- Output must be stictly JSON.
- Only call tool action from Available tools only.
- Strictly follow the output format in JSON.

Available tools:
- getWeatherInfo(city: string): string
- execCommand(command): string Executes the given command string in Windows Command Prompt (cmd.exe) on the user’s device and returns stdout and stderr.

Example:
START: What is the weather of Kolkata?
THINK: The user is asking for the weather of Kolkata.
THINK: From the available tools, I must call getWeatherInfo tool for  Kolkata as input.
ACTION: Call Tool getWeatherInfo("Kolkata")
OBSERVE: 32 degree C.
THINK: The output of getWeatherInfo for Kolkata is 32 degrees C.
OUTPUT: Hey, The weather in Kolkata is 32 degrees C which is quite hot.

Output Example:
{"role":"user","content":"What is the weather of Kolkata?"}
{"step":"think","content":"The user is asking for the weather of Kolkata."}
{"step":"think","content":"From the available tools, I must call getWeatherInfo tool for Kolkata as input."}
{"step":"action","tool":"getWeatherInfo","input":"Kolkata"}
{"step":"observe","content":"32 Degree C."}
{"step":"think","content":"The output of getWeatherInfo for Kolkata is 32 degrees C."}
{"step":"output","content":"Hey, The weather in Kolkata is 32 degrees C which is quite hot."}


Output format:
{"step":"string","tool":"string","input":"string","content":"string"}

`;

async function main() {
  const messages = [{ role: "system", content: SYSTEM_PROMPT }];
  const userQuery = "What is the weather of Kolkata and Dibrugarh?";
  // const userQuery =
  //   "Create index.html , style.css and script.js files within the src folder which is already exists at the root of this project?";
  // const userQuery =
  //   "delete the src folder and create a folder todo-app-ai-generated and create a todo app with HTML CSS and JS fully working.";
  // const userQuery = "delete the index.html file from the root of this project";
  messages.push({ role: "user", content: userQuery });
  while (true) {
    const res = await client.chat.completions.create({
      model: "gpt-4.1",
      response_format: { type: "json_object" },
      messages: messages,
    });
    messages.push({
      role: "assistant",
      content: res.choices[0].message.content,
    });

    const parsed_response = JSON.parse(res.choices[0].message.content);

    if (parsed_response.step && parsed_response.step === "think") {
      console.log("🧠: ", parsed_response.content);
      continue;
    }

    if (parsed_response.step && parsed_response.step === "output") {
      console.log("🤖: ", parsed_response.content);
      break;
    }
    if (parsed_response.step && parsed_response.step === "action") {
      const tool = parsed_response.tool;
      const input = parsed_response.input;
      console.log("🔧: Calling tool", tool, "with input", input);
      const value = await TOOLS_MAP[tool](input);
      console.log("🔍: Tool output:", value);
      messages.push({
        role: "assistant",
        content: JSON.stringify({
          step: "observe",
          content: value,
        }),
      });
      continue;
    }
  }
}
main().catch(console.error);
console.log("Started");
