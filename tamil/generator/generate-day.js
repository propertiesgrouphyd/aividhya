
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildPrompt } from "./prompt.js";
import {
  generateLessonWithGroq,
  generateMCQsWithGroq
} from "./groq.js";
import { validateDayContent } from "./validate-day.js";

/* ============================================================
   PATHS — ALL FILES INSIDE tamil/
============================================================ */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT = path.resolve(__dirname, "..");

const SYLLABUS_FILE = path.join(ROOT, "syllabus.json");
const CONFIG_FILE = path.join(ROOT, "app-config.json");
const DATA_DIR = path.join(ROOT, "data");

/* ============================================================
   ERROR HANDLING
============================================================ */

function fail(message) {
  console.error("");
  console.error("==============================================");
  console.error(" VIDHWAAN AIVidhya TAMIL — GENERATION FAILED");
  console.error("==============================================");
  console.error(message);
  console.error("==============================================");
  console.error("");
  process.exit(1);
}

/* ============================================================
   JSON READER
============================================================ */

function readJson(file) {
  try {
    if (!fs.existsSync(file)) {
      fail(`Required file not found:\n${file}`);
    }

    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    if (error?.message?.includes("GENERATION FAILED")) {
      throw error;
    }

    fail(`Invalid JSON file:\n${file}\n${error.message}`);
  }
}

/* ============================================================
   SYLLABUS
============================================================ */

function getDays(syllabusRoot) {
  if (Array.isArray(syllabusRoot)) {
    return syllabusRoot;
  }

  if (Array.isArray(syllabusRoot?.days)) {
    return syllabusRoot.days;
  }

  fail("tamil/syllabus.json does not contain a valid days array.");
}

/* ============================================================
   FIND LAST GENERATED DAY
============================================================ */

function findLastGeneratedDay() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    return 0;
  }

  const files = fs.readdirSync(DATA_DIR)
    .filter(file => /^day-\d{3}\.json$/.test(file));

  let highest = 0;

  for (const file of files) {
    const match = file.match(/^day-(\d{3})\.json$/);

    if (match) {
      highest = Math.max(highest, Number(match[1]));
    }
  }

  return highest;
}

/* ============================================================
   COURSE DATE
============================================================ */

function calculateCourseDate(startDate, dayNumber) {
  if (
    typeof startDate !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(startDate)
  ) {
    fail(`Invalid courseStartDate: ${startDate}`);
  }

  const [year, month, day] = startDate.split("-").map(Number);

  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    fail(`Invalid calendar date: ${startDate}`);
  }

  date.setUTCDate(date.getUTCDate() + dayNumber - 1);

  const resultYear = String(date.getUTCFullYear()).padStart(4, "0");
  const resultMonth = String(date.getUTCMonth() + 1).padStart(2, "0");
  const resultDay = String(date.getUTCDate()).padStart(2, "0");

  return `${resultYear}-${resultMonth}-${resultDay}`;
}

/* ============================================================
   PUBLISH TIME
============================================================ */

function createPublishAt(courseDate, publishTime) {
  if (
    typeof publishTime !== "string" ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(publishTime)
  ) {
    fail(`Invalid publishTime: ${publishTime}`);
  }

  return `${courseDate}T${publishTime}:00+05:30`;
}

/* ============================================================
   EXTRACT JSON
============================================================ */

function extractJson(responseText) {
  const text = String(responseText).trim();

  const cleaned = text
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch (error) {
    throw new Error(
      `Groq did not return valid JSON.\n${error.message}\n\nRAW RESPONSE:\n${responseText}`
    );
  }
}

/* ============================================================
   BUILD TAMIL MCQ PROMPT
============================================================ */

function buildMCQPrompt(generatedLesson) {
  return `
நீங்கள் VIDHWAAN AIVidhya தமிழ் கற்றல் செயலிக்கான
தேர்வு வினாக்களை உருவாக்கும் நிபுணர்.

கீழே கொடுக்கப்பட்டுள்ள பாடத்தின் அடிப்படையில்
சரியாக 5 உயர்தர Multiple Choice Questions (MCQs)
உருவாக்க வேண்டும்.

மொழி விதிமுறைகள்:

- அனைத்து வினாக்களும் இயல்பான, எளிமையான, சரியான தமிழில் இருக்க வேண்டும்.
- தேவையான இடங்களில் மட்டும் English technical terms பயன்படுத்தலாம்.
- பிற மொழிகளின் எழுத்துமுறைகளைப் பயன்படுத்தக்கூடாது.
- விளக்கங்கள் தெளிவான தமிழில் இருக்க வேண்டும்.

MCQ விதிமுறைகள்:

- சரியாக 5 வினாக்கள் மட்டுமே உருவாக்க வேண்டும்.
- ஒவ்வொரு வினாவிலும் சரியாக 4 பதில் விருப்பங்கள் இருக்க வேண்டும்.
- ஒவ்வொரு வினாவிற்கும் ஒரே ஒரு சரியான பதில் மட்டுமே இருக்க வேண்டும்.
- answer என்பது 0, 1, 2 அல்லது 3 என்ற zero-based index ஆக இருக்க வேண்டும்.
- ஒவ்வொரு வினாவிலும் question, options, answer, explanation இருக்க வேண்டும்.
- எந்தப் பதில் விருப்பமும் காலியாக இருக்கக்கூடாது.
- விளக்கம் காலியாக இருக்கக்கூடாது.
- மனப்பாடத்தை மட்டும் சோதிக்காமல் புரிதலைச் சோதிக்க வேண்டும்.
- கருத்தியல் மற்றும் நடைமுறை வினாக்களை கலந்து உருவாக்க வேண்டும்.
- எல்லா சரியான பதில்களும் ஒரே option-ல் இருக்கக்கூடாது.
- தெளிவற்ற அல்லது ஒன்றுக்கு மேற்பட்ட சரியான பதில்கள் இருக்கக்கூடிய வினாக்களை உருவாக்கக்கூடாது.
- ஒரே மாதிரியான வினாக்களை மீண்டும் உருவாக்கக்கூடாது.
- கொடுக்கப்பட்ட பாடத்தில் இல்லாத கருத்துகளைச் சேர்க்கக்கூடாது.

முக்கியம்:

கீழே உள்ள JSON வடிவத்தை மட்டுமே திருப்பி வழங்கவும்.

{
  "mcqs": [
    {
      "question": "தமிழ் வினா",
      "options": [
        "பதில் A",
        "பதில் B",
        "பதில் C",
        "பதில் D"
      ],
      "answer": 0,
      "explanation": "சரியான பதிலுக்கான தமிழ் விளக்கம்"
    }
  ]
}

சரியாக 5 MCQs மட்டும் வழங்கவும்.

JSON மட்டும் வழங்கவும். Markdown பயன்படுத்த வேண்டாம்.

பாடம்:

${JSON.stringify(generatedLesson, null, 2)}
`;
}

/* ============================================================
   MCQ VALIDATION
============================================================ */

function validateMCQs(mcqs) {
  if (!Array.isArray(mcqs)) {
    throw new Error("Groq response does not contain an MCQ array.");
  }

  if (mcqs.length !== 5) {
    throw new Error(
      `Expected exactly 5 MCQs, received ${mcqs.length}.`
    );
  }

  const questions = new Set();

  for (let i = 0; i < mcqs.length; i++) {
    const mcq = mcqs[i];

    if (!mcq || typeof mcq !== "object" || Array.isArray(mcq)) {
      throw new Error(`MCQ ${i + 1} is invalid.`);
    }

    if (
      typeof mcq.question !== "string" ||
      !mcq.question.trim()
    ) {
      throw new Error(`MCQ ${i + 1} has an empty question.`);
    }

    const normalizedQuestion = mcq.question
      .trim()
      .toLocaleLowerCase("ta-IN");

    if (questions.has(normalizedQuestion)) {
      throw new Error(`Duplicate MCQ question found at MCQ ${i + 1}.`);
    }

    questions.add(normalizedQuestion);

    if (!Array.isArray(mcq.options) || mcq.options.length !== 4) {
      throw new Error(`MCQ ${i + 1} must contain exactly 4 options.`);
    }

    const normalizedOptions = mcq.options.map(option => {
      if (typeof option !== "string" || !option.trim()) {
        throw new Error(`MCQ ${i + 1} contains an empty option.`);
      }

      return option.trim().toLocaleLowerCase("ta-IN");
    });

    if (new Set(normalizedOptions).size !== 4) {
      throw new Error(`MCQ ${i + 1} contains duplicate options.`);
    }

    if (
      !Number.isInteger(mcq.answer) ||
      mcq.answer < 0 ||
      mcq.answer > 3
    ) {
      throw new Error(`MCQ ${i + 1} has an invalid answer index.`);
    }

    if (
      typeof mcq.explanation !== "string" ||
      !mcq.explanation.trim()
    ) {
      throw new Error(`MCQ ${i + 1} has an empty explanation.`);
    }
  }
}

/* ============================================================
   MAIN
============================================================ */

async function main() {
  /* ----------------------------------------------------------
     API CONFIGURATION
  ---------------------------------------------------------- */

  if (!process.env.GROQ_API_KEY_1 && !process.env.GROQ_API_KEY) {
    fail(
      "Groq API key is missing. Configure GROQ_API_KEY_1 or GROQ_API_KEY in GitHub Actions Secrets."
    );
  }

  console.log("Groq API key: configured");
  console.log(
    `Groq model: ${process.env.GROQ_MODEL || "openai/gpt-oss-120b"}`
  );

  /* ----------------------------------------------------------
     READ FILES
  ---------------------------------------------------------- */

  const syllabusRoot = readJson(SYLLABUS_FILE);
  const config = readJson(CONFIG_FILE);

  const days = getDays(syllabusRoot);

  const totalDays = Number(config.totalDays);

  if (
    !Number.isInteger(totalDays) ||
    totalDays <= 0
  ) {
    fail("app-config.json contains an invalid totalDays value.");
  }

  if (days.length !== totalDays) {
    fail(
      `Tamil syllabus contains ${days.length} days but app-config.json requires ${totalDays} days.`
    );
  }

  if (!config.courseStartDate) {
    fail("app-config.json is missing courseStartDate.");
  }

  if (!config.publishTime) {
    fail("app-config.json is missing publishTime.");
  }

  if (
    config.timezone &&
    config.timezone !== "Asia/Kolkata"
  ) {
    fail("This generator expects timezone Asia/Kolkata.");
  }

  /* ----------------------------------------------------------
     FIND NEXT DAY
  ---------------------------------------------------------- */

  const lastGeneratedDay = findLastGeneratedDay();
  const nextDay = lastGeneratedDay + 1;

  console.log("");
  console.log("==============================================");
  console.log(" VIDHWAAN AIVidhya TAMIL — DAILY GENERATOR");
  console.log("==============================================");
  console.log(`Last generated day : ${lastGeneratedDay}`);
  console.log(`Next day           : ${nextDay}`);
  console.log(`Course total       : ${totalDays}`);
  console.log("==============================================");

  if (nextDay > totalDays) {
    console.log("All Tamil lessons have already been generated.");
    return;
  }

  /* ----------------------------------------------------------
     OUTPUT FILE
  ---------------------------------------------------------- */

  fs.mkdirSync(DATA_DIR, { recursive: true });

  const outputFile = path.join(
    DATA_DIR,
    `day-${String(nextDay).padStart(3, "0")}.json`
  );

  if (fs.existsSync(outputFile)) {
    fail(`${path.basename(outputFile)} already exists. Refusing to overwrite.`);
  }

  /* ----------------------------------------------------------
     SELECT SYLLABUS
  ---------------------------------------------------------- */

  const daySyllabus = days.find(
    item => Number(item.day) === nextDay
  );

  if (!daySyllabus) {
    fail(`Day ${nextDay} was not found in tamil/syllabus.json.`);
  }

  /* ----------------------------------------------------------
     COURSE METADATA
  ---------------------------------------------------------- */

  const courseDate = calculateCourseDate(
    config.courseStartDate,
    nextDay
  );

  const publishAt = createPublishAt(
    courseDate,
    config.publishTime
  );

  console.log("");
  console.log(`Selected syllabus: Day ${nextDay}`);
  console.log(`Title: ${daySyllabus.title || "Not specified"}`);
  console.log(`Course date: ${courseDate}`);
  console.log(`Publish time: ${publishAt}`);
  console.log("");

  /* ==========================================================
     STAGE 1 — LESSON GENERATION
  ========================================================== */

  console.log("==============================================");
  console.log("STAGE 1 — GENERATING TAMIL LESSON");
  console.log("==============================================");

  const lessonPrompt = buildPrompt(daySyllabus);

  let rawLessonResponse;

  try {
    rawLessonResponse = await generateLessonWithGroq(lessonPrompt);
  } catch (error) {
    fail(`Tamil lesson generation failed:\n${error.message}`);
  }

  let generatedLesson;

  try {
    generatedLesson = extractJson(rawLessonResponse);
  } catch (error) {
    fail(`Lesson JSON parsing failed:\n${error.message}`);
  }

  if (
    !generatedLesson ||
    typeof generatedLesson !== "object" ||
    Array.isArray(generatedLesson)
  ) {
    fail("Groq lesson response is not a valid JSON object.");
  }

  console.log("Tamil lesson generated successfully.");

  console.log(
    `Sections generated: ${
      Array.isArray(generatedLesson.sections)
        ? generatedLesson.sections.length
        : 0
    }`
  );

  /* ==========================================================
     STAGE 2 — MCQ GENERATION
  ========================================================== */

  console.log("");
  console.log("==============================================");
  console.log("STAGE 2 — GENERATING 5 TAMIL MCQs");
  console.log("==============================================");

  const mcqPrompt = buildMCQPrompt(generatedLesson);

  let rawMCQResponse;

  try {
    rawMCQResponse = await generateMCQsWithGroq(mcqPrompt);
  } catch (error) {
    fail(`Tamil MCQ generation failed:\n${error.message}`);
  }

  let generatedMCQs;

  try {
    generatedMCQs = extractJson(rawMCQResponse);
  } catch (error) {
    fail(`MCQ JSON parsing failed:\n${error.message}`);
  }

  if (
    !generatedMCQs ||
    typeof generatedMCQs !== "object" ||
    Array.isArray(generatedMCQs)
  ) {
    fail("Groq MCQ response is not a valid JSON object.");
  }

  try {
    validateMCQs(generatedMCQs.mcqs);
  } catch (error) {
    fail(`MCQ validation failed:\n${error.message}`);
  }

  console.log("Exactly 5 Tamil MCQs generated and validated.");

  /* ==========================================================
     BUILD FINAL LESSON
  ========================================================== */

  const generated = {
    day: nextDay,

    courseDate,

    publishAt,

    title: generatedLesson.title,

    introduction: generatedLesson.introduction,

    sections: generatedLesson.sections,

    practice: generatedLesson.practice,

    keyTakeaways: generatedLesson.keyTakeaways,

    mcqs: generatedMCQs.mcqs,

    aiUpdate: {
      enabled: false,
      title: "AI புதுப்பிப்பு",
      items: []
    }
  };

  /* ==========================================================
     FINAL VALIDATION
  ========================================================== */

  console.log("");
  console.log("==============================================");
  console.log("FINAL LESSON VALIDATION");
  console.log("==============================================");

  try {
    validateDayContent(generated, nextDay);
  } catch (error) {
    fail(`Final Tamil lesson validation failed:\n${error.message}`);
  }

  /* ==========================================================
     WRITE JSON — NEVER OVERWRITE
  ========================================================== */

  try {
    fs.writeFileSync(
      outputFile,
      `${JSON.stringify(generated, null, 2)}\n`,
      {
        encoding: "utf8",
        flag: "wx"
      }
    );
  } catch (error) {
    fail(`Could not write lesson file:\n${error.message}`);
  }

  /* ==========================================================
     SUCCESS
  ========================================================== */

  console.log("");
  console.log("==============================================");
  console.log("TAMIL DAILY LESSON GENERATED SUCCESSFULLY");
  console.log("==============================================");
  console.log(`Day        : ${nextDay}`);
  console.log(`Date       : ${courseDate}`);
  console.log(`Output     : ${path.relative(ROOT, outputFile)}`);
  console.log(`Sections   : ${generated.sections.length}`);
  console.log(`MCQs       : ${generated.mcqs.length}`);
  console.log("AI Update  : Disabled");
  console.log("Validation : PASSED");
  console.log("==============================================");
}

/* ============================================================
   START
============================================================ */

main().catch(error => {
  fail(
    error?.stack ||
    error?.message ||
    String(error)
  );
});
