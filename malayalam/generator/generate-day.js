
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
   PATHS — ALL FILES INSIDE malayalam/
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
  console.error(" VIDHWAAN AIVidhya MALAYALAM — GENERATION FAILED");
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

  fail("malayalam/syllabus.json does not contain a valid days array.");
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
   BUILD MALAYALAM MCQ PROMPT
============================================================ */

function buildMCQPrompt(generatedLesson) {
  return `
നിങ്ങൾ VIDHWAAN AIVidhya മലയാളം പഠന ആപ്പിനുവേണ്ടി
ചോദ്യങ്ങൾ തയ്യാറാക്കുന്ന ഒരു വിദഗ്ധനാണ്.

താഴെ നൽകിയിരിക്കുന്ന പാഠത്തെ അടിസ്ഥാനമാക്കി
കൃത്യമായി 5 ഉയർന്ന നിലവാരമുള്ള
Multiple Choice Questions (MCQs) തയ്യാറാക്കണം.

ഭാഷാ നിയമങ്ങൾ:

- എല്ലാ ചോദ്യങ്ങളും സ്വാഭാവികവും ലളിതവും ശരിയായ മലയാളത്തിലുമായിരിക്കണം.
- ആവശ്യമായ സാഹചര്യങ്ങളിൽ മാത്രം English technical terms ഉപയോഗിക്കാം.
- മറ്റ് ഭാഷകളുടെ ലിപികൾ ഉപയോഗിക്കരുത്.
- വിശദീകരണങ്ങൾ വ്യക്തമായ മലയാളത്തിലായിരിക്കണം.
- ഇംഗ്ലീഷിൽ നിന്ന് വാക്കുതോറും വിവർത്തനം ചെയ്തതുപോലെയുള്ള മലയാളം ഒഴിവാക്കുക.

MCQ നിയമങ്ങൾ:

- കൃത്യമായി 5 ചോദ്യങ്ങൾ മാത്രം തയ്യാറാക്കണം.
- ഓരോ ചോദ്യത്തിനും കൃത്യമായി 4 ഉത്തര ഓപ്ഷനുകൾ ഉണ്ടായിരിക്കണം.
- ഓരോ ചോദ്യത്തിനും ഒരേയൊരു ശരിയായ ഉത്തരം മാത്രമേ ഉണ്ടാകാവൂ.
- answer എന്നത് 0, 1, 2 അല്ലെങ്കിൽ 3 എന്ന zero-based index ആയിരിക്കണം.
- ഓരോ ചോദ്യത്തിലും question, options, answer, explanation എന്നിവ ഉണ്ടായിരിക്കണം.
- ഒരു ഉത്തര ഓപ്ഷനും ശൂന്യമായിരിക്കരുത്.
- വിശദീകരണം ശൂന്യമായിരിക്കരുത്.
- മനഃപാഠം മാത്രം പരിശോധിക്കാതെ വിഷയത്തെക്കുറിച്ചുള്ള ധാരണ പരിശോധിക്കണം.
- ആശയപരവും പ്രായോഗികവുമായ ചോദ്യങ്ങൾ ഉൾപ്പെടുത്തണം.
- എല്ലാ ശരിയുത്തരങ്ങളും ഒരേ option-ൽ വരരുത്.
- അവ്യക്തമായ ചോദ്യങ്ങളോ ഒന്നിലധികം ശരിയുത്തരങ്ങളുള്ള ചോദ്യങ്ങളോ ഉണ്ടാക്കരുത്.
- ഒരേ തരത്തിലുള്ള ചോദ്യങ്ങൾ ആവർത്തിക്കരുത്.
- നൽകിയിരിക്കുന്ന പാഠത്തിൽ ഇല്ലാത്ത ആശയങ്ങൾ ചേർക്കരുത്.
- ശരിയായ ഉത്തരത്തിനുള്ള വിശദീകരണം ആ ഉത്തരവുമായി കൃത്യമായി പൊരുത്തപ്പെടണം.

പ്രധാന നിർദ്ദേശം:

താഴെ നൽകിയിരിക്കുന്ന JSON ഘടന മാത്രം തിരികെ നൽകുക.

{
  "mcqs": [
    {
      "question": "മലയാളത്തിലുള്ള ചോദ്യം",
      "options": [
        "ഉത്തരം A",
        "ഉത്തരം B",
        "ഉത്തരം C",
        "ഉത്തരം D"
      ],
      "answer": 0,
      "explanation": "ശരിയായ ഉത്തരത്തിനുള്ള മലയാളത്തിലുള്ള വിശദീകരണം"
    }
  ]
}

കൃത്യമായി 5 MCQs മാത്രം നൽകുക.

JSON മാത്രം നൽകുക. Markdown ഉപയോഗിക്കരുത്.

പാഠം:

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
      .toLocaleLowerCase("ml-IN");

    if (questions.has(normalizedQuestion)) {
      throw new Error(
        `Duplicate MCQ question found at MCQ ${i + 1}.`
      );
    }

    questions.add(normalizedQuestion);

    if (!Array.isArray(mcq.options) || mcq.options.length !== 4) {
      throw new Error(
        `MCQ ${i + 1} must contain exactly 4 options.`
      );
    }

    const normalizedOptions = mcq.options.map(option => {
      if (typeof option !== "string" || !option.trim()) {
        throw new Error(
          `MCQ ${i + 1} contains an empty option.`
        );
      }

      return option.trim().toLocaleLowerCase("ml-IN");
    });

    if (new Set(normalizedOptions).size !== 4) {
      throw new Error(
        `MCQ ${i + 1} contains duplicate options.`
      );
    }

    if (
      !Number.isInteger(mcq.answer) ||
      mcq.answer < 0 ||
      mcq.answer > 3
    ) {
      throw new Error(
        `MCQ ${i + 1} has an invalid answer index.`
      );
    }

    if (
      typeof mcq.explanation !== "string" ||
      !mcq.explanation.trim()
    ) {
      throw new Error(
        `MCQ ${i + 1} has an empty explanation.`
      );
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

  if (!process.env.GROQ_API_KEY_4) {
    fail(
      "Groq API key is missing. Configure GROQ_API_KEY_4 in GitHub Actions Secrets."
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
      `Malayalam syllabus contains ${days.length} days but app-config.json requires ${totalDays} days.`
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
  console.log(" VIDHWAAN AIVidhya MALAYALAM — DAILY GENERATOR");
  console.log("==============================================");
  console.log(`Last generated day : ${lastGeneratedDay}`);
  console.log(`Next day           : ${nextDay}`);
  console.log(`Course total       : ${totalDays}`);
  console.log("==============================================");

  if (nextDay > totalDays) {
    console.log("All Malayalam lessons have already been generated.");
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
    fail(
      `${path.basename(outputFile)} already exists. Refusing to overwrite.`
    );
  }

  /* ----------------------------------------------------------
     SELECT SYLLABUS
  ---------------------------------------------------------- */

  const daySyllabus = days.find(
    item => Number(item.day) === nextDay
  );

  if (!daySyllabus) {
    fail(
      `Day ${nextDay} was not found in malayalam/syllabus.json.`
    );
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
  console.log("STAGE 1 — GENERATING MALAYALAM LESSON");
  console.log("==============================================");

  const lessonPrompt = buildPrompt(daySyllabus);

  let rawLessonResponse;

  try {
    rawLessonResponse = await generateLessonWithGroq(lessonPrompt);

  } catch (error) {
    fail(`Malayalam lesson generation failed:\n${error.message}`);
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

  console.log("Malayalam lesson generated successfully.");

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
  console.log("STAGE 2 — GENERATING 5 MALAYALAM MCQs");
  console.log("==============================================");

  const mcqPrompt = buildMCQPrompt(generatedLesson);

  let rawMCQResponse;

  try {
    rawMCQResponse = await generateMCQsWithGroq(mcqPrompt);

  } catch (error) {
    fail(`Malayalam MCQ generation failed:\n${error.message}`);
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

  console.log("Exactly 5 Malayalam MCQs generated and validated.");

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
      title: "AI അപ്‌ഡേറ്റ്",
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
    fail(`Final Malayalam lesson validation failed:\n${error.message}`);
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
  console.log("MALAYALAM DAILY LESSON GENERATED SUCCESSFULLY");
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
