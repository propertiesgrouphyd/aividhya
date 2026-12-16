
(() => {
  "use strict";

  const COURSE = Object.freeze({
    totalDays: 365,
    startDate: "2026-12-13",
    publishHour: 6,
    timezone: "Asia/Kolkata",
    dataPath: "./data/"
  });

  const state = {
    selectedDay: null,
    selectedLesson: null
  };

  const el = {
    dayGrid: document.getElementById("dayGrid"),
    todayLabel: document.getElementById("todayLabel"),
    dayNavigator: document.getElementById("dayNavigator"),
    lessonView: document.getElementById("lessonView"),
    lessonContainer: document.getElementById("lessonContainer"),
    backButton: document.getElementById("backButton"),
    statusView: document.getElementById("statusView"),
    statusTitle: document.getElementById("statusTitle"),
    statusMessage: document.getElementById("statusMessage"),
    statusBackButton: document.getElementById("statusBackButton")
  };

  function getISTNow() {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: COURSE.timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23"
    }).formatToParts(new Date());

    const values = {};

    for (const part of parts) {
      if (part.type !== "literal") {
        values[part.type] = part.value;
      }
    }

    return {
      year: Number(values.year),
      month: Number(values.month),
      day: Number(values.day),
      hour: Number(values.hour),
      minute: Number(values.minute),
      second: Number(values.second)
    };
  }

  function dateOnlyToUTC(dateString) {
    const [year, month, day] = dateString.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day));
  }

  function getCourseDate(dayNumber) {
    const date = dateOnlyToUTC(COURSE.startDate);
    date.setUTCDate(date.getUTCDate() + dayNumber - 1);
    return date.toISOString().slice(0, 10);
  }

  function getPublishDate(dayNumber) {
    const date = getCourseDate(dayNumber);
    return `${date}T06:00:00+05:30`;
  }

  function isDayUnlocked(dayNumber) {
    const courseDate = getCourseDate(dayNumber);
    const now = getISTNow();

    const today =
      `${now.year.toString().padStart(4, "0")}-` +
      `${now.month.toString().padStart(2, "0")}-` +
      `${now.day.toString().padStart(2, "0")}`;

    if (courseDate < today) return true;
    if (courseDate > today) return false;

    return now.hour >= COURSE.publishHour;
  }

  function getLatestUnlockedDay() {
    let latest = 0;

    for (let day = 1; day <= COURSE.totalDays; day++) {
      if (isDayUnlocked(day)) {
        latest = day;
      } else {
        break;
      }
    }

    return latest;
  }

  function formatCourseDate(dateString) {
    const date = dateOnlyToUTC(dateString);

    return new Intl.DateTimeFormat("ml-IN", {
      timeZone: "UTC",
      day: "numeric",
      month: "long",
      year: "numeric"
    }).format(date);
  }

  function formatTodayLabel() {
    const now = getISTNow();
    const date = new Date(Date.UTC(now.year, now.month - 1, now.day));

    return new Intl.DateTimeFormat("ml-IN", {
      timeZone: "UTC",
      day: "numeric",
      month: "long",
      year: "numeric"
    }).format(date);
  }

  function escapeHTML(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function textToHTML(value) {
    const normalized = String(value ?? "")
      .replace(/\\n/g, "\n")
      .replace(/\r\n?/g, "\n");

    return escapeHTML(normalized)
      .replace(/\n\n+/g, "</p><p>")
      .replace(/\n/g, "<br>");
  }

  function showNavigator() {
    state.selectedDay = null;
    state.selectedLesson = null;

    el.lessonView.hidden = true;
    el.statusView.hidden = true;
    el.dayNavigator.hidden = false;

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function showLessonView() {
    el.dayNavigator.hidden = true;
    el.statusView.hidden = true;
    el.lessonView.hidden = false;
  }

  function showStatus(title, message) {
    el.dayNavigator.hidden = true;
    el.lessonView.hidden = true;
    el.statusView.hidden = false;

    el.statusTitle.textContent = title;
    el.statusMessage.textContent = message;

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderDayGrid() {
    const latestDay = getLatestUnlockedDay();

    el.dayGrid.innerHTML = "";

    const fragment = document.createDocumentFragment();

    for (let day = 1; day <= COURSE.totalDays; day++) {
      const unlocked = day <= latestDay;

      const button = document.createElement("button");
      button.type = "button";
      button.className = "day-circle";
      button.dataset.day = String(day);

      button.setAttribute(
        "aria-label",
        unlocked
          ? `ദിവസം ${day}`
          : `ദിവസം ${day} — ലോക്ക് ചെയ്തിരിക്കുന്നു`
      );

      if (unlocked) {
        button.classList.add("available");

        if (day === latestDay) {
          button.classList.add("latest");
        }

        button.addEventListener("click", () => openLesson(day));
      } else {
        button.classList.add("locked");
        button.disabled = true;
      }

      const number = document.createElement("span");
      number.className = "day-number";
      number.textContent = String(day);

      button.appendChild(number);
      fragment.appendChild(button);
    }

    el.dayGrid.appendChild(fragment);
    updateTodayLabel(latestDay);
  }

  function updateTodayLabel(latestDay) {
    const now = getISTNow();
    const today = formatTodayLabel();

    if (latestDay === 0) {
      el.todayLabel.innerHTML = `
        <span class="today-label-main">
          ${escapeHTML(today)}
        </span>
        <span class="today-label-sub">
          ഒന്നാം ദിവസം രാവിലെ 6:00 മണിക്ക് തുറക്കും
        </span>
      `;
      return;
    }

    const courseDate = getCourseDate(latestDay);

    const todayDate =
      `${now.year.toString().padStart(4, "0")}-` +
      `${String(now.month).padStart(2, "0")}-` +
      `${String(now.day).padStart(2, "0")}`;

    if (courseDate === todayDate) {
      el.todayLabel.innerHTML = `
        <span class="today-label-main">
          ${escapeHTML(today)}
        </span>
        <span class="today-label-sub">
          ദിവസം ${latestDay} ഇപ്പോൾ ലഭ്യമാണ്
        </span>
      `;
    } else {
      el.todayLabel.innerHTML = `
        <span class="today-label-main">
          ${escapeHTML(today)}
        </span>
        <span class="today-label-sub">
          ദിവസം ${latestDay} വരെ ലഭ്യമാണ്
        </span>
      `;
    }
  }

  async function openLesson(dayNumber) {
    if (!Number.isInteger(dayNumber)) return;
    if (dayNumber < 1 || dayNumber > COURSE.totalDays) return;

    if (!isDayUnlocked(dayNumber)) {
      showStatus(
        "പാഠം ഇതുവരെ ലഭ്യമല്ല",
        "ഇന്നത്തെ പാഠം രാവിലെ 6:00 മണിക്ക് ലഭ്യമാകും."
      );
      return;
    }

    state.selectedDay = dayNumber;

    showLessonView();

    el.lessonContainer.innerHTML = `
      <div class="lesson-loading">
        <div class="loading-spinner" aria-hidden="true"></div>
        <p>പാഠം ലോഡ് ചെയ്യുന്നു...</p>
      </div>
    `;

    window.scrollTo({ top: 0, behavior: "smooth" });

    try {
      const response = await fetch(
        `${COURSE.dataPath}day-${String(dayNumber).padStart(3, "0")}.dat`,
        { cache: "default" }
      );

      if (!response.ok) {
        throw new Error(`Lesson file returned HTTP ${response.status}`);
      }

      const encryptedData = new Uint8Array(
        await response.arrayBuffer()
      );

      const lesson = await decryptLessonData(encryptedData);

      validateLessonIdentity(lesson, dayNumber);

      state.selectedLesson = lesson;

      renderLesson(lesson);

      requestAnimationFrame(() => {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    } catch (error) {
      console.error(error);

      showStatus(
        "പാഠം ലഭ്യമല്ല",
        `ദിവസം ${dayNumber} നുള്ള പാഠ ഫയൽ ഇപ്പോൾ ലഭ്യമല്ല.`
      );
    }
  }

  const AIVIDHYA_DATA_KEY = "__AIVIDHYA_DATA_KEY__";

  function base64ToBytes(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);

    for (let index = 0; index < binary.length; index++) {
      bytes[index] = binary.charCodeAt(index);
    }

    return bytes;
  }

  async function decryptLessonData(encryptedData) {
    if (
      typeof AIVIDHYA_DATA_KEY !== "string" ||
      !AIVIDHYA_DATA_KEY
    ) {
      throw new Error("Lesson decryption key is not configured.");
    }

    const data = encryptedData;

    if (data.length <= 28) {
      throw new Error("Protected lesson file is invalid.");
    }

    const iv = data.slice(0, 12);
    const authTag = data.slice(12, 28);
    const ciphertext = data.slice(28);

    const encryptedPayload = new Uint8Array(
      ciphertext.length + authTag.length
    );

    encryptedPayload.set(ciphertext, 0);
    encryptedPayload.set(authTag, ciphertext.length);

    const rawKey = base64ToBytes(AIVIDHYA_DATA_KEY);

    if (rawKey.length !== 32) {
      throw new Error("Invalid AIVidhya data key.");
    }

    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      rawKey,
      { name: "AES-GCM" },
      false,
      ["decrypt"]
    );

    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      cryptoKey,
      encryptedPayload
    );

    const compressedData = new Uint8Array(decrypted);

    let jsonText;

    if ("DecompressionStream" in window) {
      const stream = new Blob([compressedData])
        .stream()
        .pipeThrough(new DecompressionStream("gzip"));

      const decompressed = await new Response(stream).arrayBuffer();

      jsonText = new TextDecoder().decode(decompressed);
    } else {
      throw new Error(
        "This browser does not support gzip decompression."
      );
    }

    return JSON.parse(jsonText);
  }

  function validateLessonIdentity(lesson, requestedDay) {
    if (!lesson || typeof lesson !== "object") {
      throw new Error("Invalid lesson JSON.");
    }

    if (Number(lesson.day) !== Number(requestedDay)) {
      throw new Error("Lesson day does not match requested day.");
    }

    if (
      typeof lesson.title !== "string" ||
      !lesson.title.trim()
    ) {
      throw new Error("Lesson title is missing.");
    }
  }

  function renderLesson(lesson) {
    const sections = Array.isArray(lesson.sections)
      ? lesson.sections
      : [];

    const takeaways = Array.isArray(lesson.keyTakeaways)
      ? lesson.keyTakeaways
      : [];

    const mcqs = Array.isArray(lesson.mcqs)
      ? lesson.mcqs
      : [];

    const aiUpdate =
      lesson.aiUpdate && lesson.aiUpdate.enabled === true
        ? lesson.aiUpdate
        : null;

    el.lessonContainer.innerHTML = `
      <article class="lesson-article">

        <div class="lesson-hero">

          <div class="lesson-day-badge">
            ദിവസം ${escapeHTML(lesson.day)}
          </div>

          <h1>
            ${escapeHTML(lesson.title)}
          </h1>

          <div class="lesson-date">
            ${escapeHTML(formatCourseDate(lesson.courseDate))}
            · രാവിലെ 6:00
          </div>

          ${
            lesson.introduction
              ? `
                <div class="lesson-introduction">
                  ${textToHTML(lesson.introduction)}
                </div>
              `
              : ""
          }

        </div>

        <div class="lesson-body">

          ${sections.map(renderSection).join("")}

          ${aiUpdate ? renderAIUpdate(aiUpdate) : ""}

          ${lesson.practice ? renderPractice(lesson.practice) : ""}

          ${takeaways.length ? renderTakeaways(takeaways) : ""}

          ${mcqs.length ? renderMCQs(mcqs) : ""}

        </div>

      </article>
    `;

    attachMCQHandlers();
  }

  function renderSection(section, index) {
    if (!section) return "";

    const paragraphs = Array.isArray(section.paragraphs)
      ? section.paragraphs
      : [];

    const example = section.example;

    return `
      <section class="lesson-section">

        <div class="section-number">
          ${String(index + 1).padStart(2, "0")}
        </div>

        <div class="section-content">

          <h2>
            ${escapeHTML(section.heading || "")}
          </h2>

          ${
            section.subheading
              ? `
                <div class="section-subheading">
                  ${escapeHTML(section.subheading)}
                </div>
              `
              : ""
          }

          <div class="section-paragraphs">
            ${paragraphs
              .map(paragraph => `<p>${textToHTML(paragraph)}</p>`)
              .join("")}
          </div>

          ${
            example
              ? `
                <div class="example-card">

                  <div class="example-label">
                    യഥാർത്ഥ ജീവിതത്തിലെ ഉദാഹരണം
                  </div>

                  <h3>
                    ${escapeHTML(example.title || "ഉദാഹരണം")}
                  </h3>

                  <p>
                    ${textToHTML(example.content || "")}
                  </p>

                </div>
              `
              : ""
          }

        </div>

      </section>
    `;
  }

  function renderAIUpdate(aiUpdate) {
    const items = Array.isArray(aiUpdate.items)
      ? aiUpdate.items
      : [];

    if (!items.length) return "";

    return `
      <section class="ai-update-card">

        <div class="ai-update-label">
          AI അപ്‌ഡേറ്റ്
        </div>

        <h2>
          ${escapeHTML(aiUpdate.title || "AI അപ്‌ഡേറ്റ്")}
        </h2>

        <div class="ai-update-items">
          ${items
            .map(item => `
              <div class="ai-update-item">
                ${textToHTML(item)}
              </div>
            `)
            .join("")}
        </div>

      </section>
    `;
  }

  function renderPractice(practice) {
    return `
      <section class="practice-card">

        <div class="practice-label">
          സ്വയം പരീക്ഷിച്ചുനോക്കൂ
        </div>

        <h2>
          ${escapeHTML(practice.title || "പരിശീലനം")}
        </h2>

        <p>
          ${textToHTML(practice.instruction || "")}
        </p>

      </section>
    `;
  }

  function renderTakeaways(takeaways) {
    return `
      <section class="takeaways-card">

        <div class="takeaways-label">
          പ്രധാന കാര്യങ്ങൾ
        </div>

        <h2>ഇന്ന് ഓർത്തിരിക്കേണ്ട കാര്യങ്ങൾ</h2>

        <ul>
          ${takeaways
            .map(item => `
              <li>
                <span class="takeaway-check">
                  ✓
                </span>
                <span>
                  ${textToHTML(item)}
                </span>
              </li>
            `)
            .join("")}
        </ul>

      </section>
    `;
  }

  function renderMCQs(mcqs) {
    return `
      <section class="mcq-section">

        <div class="mcq-header">

          <div class="mcq-label">
            പരിശീലനം
          </div>

          <h2>
            നിങ്ങളുടെ അറിവ് പരിശോധിക്കൂ
          </h2>

          <p>
            ശരിയായ ഉത്തരം തിരഞ്ഞെടുക്കുക.
            തെറ്റായ ഉത്തരം ചുവപ്പിലും,
            ശരിയായ ഉത്തരം പച്ചയിലും കാണിക്കും.
          </p>

        </div>

        <div class="mcq-list">

          ${mcqs
            .map((mcq, questionIndex) =>
              renderMCQ(mcq, questionIndex)
            )
            .join("")}

        </div>

      </section>
    `;
  }

  function renderMCQ(mcq, questionIndex) {
    const options = Array.isArray(mcq.options)
      ? mcq.options
      : [];

    return `
      <article
        class="mcq-card"
        data-question="${questionIndex}"
        data-answer="${Number(mcq.answer)}"
      >

        <div class="mcq-header-row">

          <div class="mcq-number">
            ചോദ്യം ${questionIndex + 1}
          </div>

          <button
            type="button"
            class="mcq-share-button"
            aria-label="ഈ ചോദ്യം പങ്കിടുക"
            title="ഈ ചോദ്യം പങ്കിടുക"
          >
            ↗
          </button>

        </div>

        <h3 class="mcq-question">
          ${escapeHTML(mcq.question || "")}
        </h3>

        <div class="mcq-options">

          ${options
            .map((option, optionIndex) => `
              <button
                type="button"
                class="mcq-option"
                data-option="${optionIndex}"
              >

                <span class="option-letter">
                  ${String.fromCharCode(65 + optionIndex)}
                </span>

                <span class="option-text">
                  ${escapeHTML(option)}
                </span>

              </button>
            `)
            .join("")}

        </div>

        <div
          class="mcq-feedback"
          aria-live="polite"
        ></div>

      </article>
    `;
  }

  function attachMCQHandlers() {
    const cards = el.lessonContainer.querySelectorAll(".mcq-card");

    cards.forEach(card => {
      const options = card.querySelectorAll(".mcq-option");

      options.forEach(button => {
        button.addEventListener("click", () => {
          handleMCQAnswer(card, button);
        });
      });

      const shareButton = card.querySelector(".mcq-share-button");

      if (shareButton) {
        shareButton.addEventListener("click", event => {
          event.preventDefault();
          event.stopPropagation();
          shareAIVidhyaMCQ(card);
        });
      }
    });
  }

  function handleMCQAnswer(card, selectedButton) {
    if (card.classList.contains("answered")) return;

    const selected = Number(selectedButton.dataset.option);
    const correct = Number(card.dataset.answer);

    const allOptions = card.querySelectorAll(".mcq-option");
    const feedback = card.querySelector(".mcq-feedback");

    const lesson = state.selectedLesson;
    const questionIndex = Number(card.dataset.question);
    const question = lesson?.mcqs?.[questionIndex];

    card.classList.add("answered");

    allOptions.forEach(button => {
      button.disabled = true;
    });

    if (selected === correct) {
      selectedButton.classList.add("correct");
      card.classList.add("answer-correct");

      feedback.innerHTML = `
        <div class="feedback-title">
          ✓ ശരിയായ ഉത്തരം
        </div>

        ${
          question?.explanation
            ? `
              <div class="feedback-explanation">
                ${textToHTML(question.explanation)}
              </div>
            `
            : ""
        }
      `;

      return;
    }

    selectedButton.classList.add("wrong");
    card.classList.add("answer-wrong");

    const correctButton = card.querySelector(
      `.mcq-option[data-option="${correct}"]`
    );

    if (correctButton) {
      correctButton.classList.add("correct");
    }

    feedback.innerHTML = `
      <div class="feedback-title">
        ✕ ഇത് ശരിയായ ഉത്തരമല്ല
      </div>

      <div class="feedback-correct">
        ✓ ശരിയായ ഉത്തരം:
        ${
          correctButton
            ? escapeHTML(
                correctButton.querySelector(".option-text")?.textContent || ""
              )
            : ""
        }
      </div>

      ${
        question?.explanation
          ? `
            <div class="feedback-explanation">
              ${textToHTML(question.explanation)}
            </div>
          `
          : ""
      }
    `;
  }

  function wrapAIVidhyaCanvasText(context, text, maxWidth, fontSize) {
    context.font =
      `500 ${fontSize}px "Noto Sans Malayalam", "Noto Sans", Arial, sans-serif`;

    const words = String(text).split(/\s+/);
    const lines = [];

    let line = "";

    words.forEach(word => {
      const test = line ? `${line} ${word}` : word;

      if (context.measureText(test).width <= maxWidth) {
        line = test;
      } else {
        if (line) lines.push(line);
        line = word;
      }
    });

    if (line) lines.push(line);

    return lines.length ? lines : [""];
  }

  function drawAIVidhyaCanvasLines(
    context,
    text,
    x,
    y,
    maxWidth,
    fontSize,
    lineHeight
  ) {
    const lines = wrapAIVidhyaCanvasText(
      context,
      text,
      maxWidth,
      fontSize
    );

    context.font =
      `700 ${fontSize}px "Noto Sans Malayalam", "Noto Sans", Arial, sans-serif`;

    lines.forEach((line, index) => {
      context.fillText(
        line,
        x,
        y + index * fontSize * lineHeight
      );
    });

    return y + lines.length * fontSize * lineHeight;
  }

  function roundedAIVidhyaRect(
    context,
    x,
    y,
    width,
    height,
    radius
  ) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
  }

  function createAIVidhyaMCQShareImage(question, options) {
    return new Promise((resolve, reject) => {
      try {
        const canvas = document.createElement("canvas");

        canvas.width = 1080;
        canvas.height = 1920;

        const context = canvas.getContext("2d");

        if (!context) {
          throw new Error("Canvas unavailable.");
        }

        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);

        const gold = "#c99700";
        const dark = "#17191c";
        const muted = "#5f6368";

        context.textAlign = "center";
        context.fillStyle = gold;

        context.font = '700 32px "Arial",sans-serif';
        context.fillText(
          "AIVIDHYA.VIDHWAAN.COM/MALAYALAM",
          540,
          110
        );

        context.font = '800 58px "Arial",sans-serif';
        context.fillText("VIDHWAAN AIVIDHYA", 540, 315);

        context.strokeStyle = gold;
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(390, 350);
        context.lineTo(690, 350);
        context.stroke();

        context.textAlign = "left";

        let y = 465;

        context.fillStyle = dark;
        context.font =
          '700 40px "Noto Sans Malayalam", "Noto Sans", Arial, sans-serif';

        y = drawAIVidhyaCanvasLines(
          context,
          question,
          80,
          y,
          920,
          40,
          1.45
        );

        y += 55;

        options.forEach((option, index) => {
          const letter = String.fromCharCode(65 + index);

          const lines = wrapAIVidhyaCanvasText(
            context,
            option,
            830,
            30
          );

          const height = Math.max(90, lines.length * 44 + 38);

          roundedAIVidhyaRect(
            context,
            80,
            y,
            920,
            height,
            18
          );

          context.fillStyle = "#fffdf6";
          context.fill();

          context.strokeStyle = "#e7cf83";
          context.lineWidth = 2;
          context.stroke();

          context.fillStyle = gold;
          context.font = '800 32px "Arial",sans-serif';
          context.fillText(letter, 112, y + 55);

          context.fillStyle = dark;
          context.font =
            '500 30px "Noto Sans Malayalam", "Noto Sans", Arial, sans-serif';

          lines.forEach((line, lineIndex) => {
            context.fillText(
              line,
              170,
              y + 43 + lineIndex * 44
            );
          });

          y += height + 22;
        });

        context.strokeStyle = gold;
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(80, 1690);
        context.lineTo(1000, 1690);
        context.stroke();

        context.textAlign = "center";
        context.fillStyle = dark;
        context.font = '800 36px "Arial",sans-serif';
        context.fillText("VIDHWAAN", 540, 1755);

        context.fillStyle = muted;
        context.font = '500 24px "Arial",sans-serif';
        context.fillText(
          "Village Based Global Technology Company",
          540,
          1802
        );

        context.fillStyle = gold;
        context.font = '700 25px "Arial",sans-serif';
        context.fillText("vidhwaan.com", 540, 1852);

        canvas.toBlob(blob => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error("Unable to create image."));
          }
        }, "image/png");

      } catch (error) {
        reject(error);
      }
    });
  }

  function downloadAIVidhyaBlob(blob, fileName) {
    const url = URL.createObjectURL(blob);

    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function shareAIVidhyaMCQ(card) {
    if (!card) return;

    const shareButton = card.querySelector(".mcq-share-button");
    const originalText = shareButton
      ? shareButton.textContent
      : "";

    try {
      if (shareButton) {
        shareButton.disabled = true;
        shareButton.textContent = "…";
      }

      const questionElement = card.querySelector(".mcq-question");

      const optionElements = card.querySelectorAll(
        ".mcq-option .option-text"
      );

      const question = questionElement
        ? questionElement.textContent.trim()
        : "";

      const options = Array.from(optionElements)
        .map(option => option.textContent.trim())
        .filter(Boolean);

      if (!question || !options.length) {
        throw new Error("MCQ content unavailable.");
      }

      const blob = await createAIVidhyaMCQShareImage(
        question,
        options
      );

      const day = state.selectedDay || 0;
      const index = Number(card.dataset.question) + 1;

      const fileName =
        `vidhwaan-aividhya-malayalam-mcq-day-${day}-q-${index}.png`;

      const file = new File([blob], fileName, {
        type: "image/png"
      });

      if (
        navigator.share &&
        (!navigator.canShare || navigator.canShare({ files: [file] }))
      ) {
        try {
          await navigator.share({
            title: "VIDHWAAN AIVidhya ചോദ്യം",
            text: "AI ചോദ്യം — VIDHWAAN AIVidhya",
            files: [file]
          });

          return;
        } catch (error) {
          if (error && error.name === "AbortError") {
            return;
          }
        }
      }

      downloadAIVidhyaBlob(blob, fileName);

      showAIVidhyaToast("ചോദ്യത്തിന്റെ ചിത്രം ഡൗൺലോഡ് ചെയ്തു.");

    } catch (error) {
      console.error("AIVidhya MCQ share failed:", error);

      showAIVidhyaToast(
        "പങ്കിടാനുള്ള ചിത്രം സൃഷ്ടിക്കാനായില്ല. വീണ്ടും ശ്രമിക്കുക."
      );

    } finally {
      if (shareButton) {
        shareButton.disabled = false;
        shareButton.textContent = originalText;
      }
    }
  }

  function showAIVidhyaToast(message) {
    let toast = document.getElementById("aividhya-mcq-toast");

    if (!toast) {
      toast = document.createElement("div");

      toast.id = "aividhya-mcq-toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");

      Object.assign(toast.style, {
        position: "fixed",
        left: "50%",
        bottom: "24px",
        transform: "translateX(-50%)",
        zIndex: "3000",
        padding: "11px 16px",
        borderRadius: "12px",
        background: "#17191c",
        color: "#fff",
        fontSize: "14px",
        fontWeight: "700",
        boxShadow: "0 10px 30px rgba(15,23,42,.18)",
        maxWidth: "calc(100% - 32px)",
        textAlign: "center"
      });

      document.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.hidden = false;

    clearTimeout(toast._timer);

    toast._timer = setTimeout(() => {
      toast.hidden = true;
    }, 2600);
  }

  function bindEvents() {
    if (el.backButton) {
      el.backButton.addEventListener("click", showNavigator);
    }

    if (el.statusBackButton) {
      el.statusBackButton.addEventListener("click", showNavigator);
    }

    window.addEventListener("popstate", () => {
      showNavigator();
    });
  }

  async function checkForPWAUpdate() {
    if (!("serviceWorker" in navigator)) return;

    try {
      const registration = await navigator.serviceWorker.getRegistration();

      if (!registration) return;

      await registration.update();

      let reloading = false;

      navigator.serviceWorker.addEventListener(
        "controllerchange",
        () => {
          if (reloading) return;

          reloading = true;
          window.location.reload();
        },
        { once: true }
      );

    } catch (error) {
      console.warn(
        "VIDHWAAN AIVidhya: PWA അപ്‌ഡേറ്റ് പരിശോധിക്കാനായില്ല.",
        error
      );
    }
  }

  function init() {
    checkForPWAUpdate();

    if (!el.dayGrid || !el.lessonView || !el.lessonContainer) {
      console.error(
        "VIDHWAAN AIVidhya: ആവശ്യമായ DOM ഘടകങ്ങൾ ലഭ്യമല്ല."
      );
      return;
    }

    bindEvents();
    renderDayGrid();

    el.lessonView.hidden = true;
    el.statusView.hidden = true;
    el.dayNavigator.hidden = false;

    console.log("==============================================");
    console.log(" VIDHWAAN AIVidhya — ഫ്രണ്ട്‌എൻഡ് ആപ്പ് തയ്യാറാണ്");
    console.log("==============================================");
    console.log(`Course start : ${COURSE.startDate}`);
    console.log(`Total days   : ${COURSE.totalDays}`);
    console.log(`Latest day   : ${getLatestUnlockedDay()}`);
    console.log("Unlock time  : 06:00 Asia/Kolkata");
    console.log("==============================================");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, {
      once: true
    });
  } else {
    init();
  }
})();

(() => {
  let deferredInstallPrompt = null;

  const installButton = document.getElementById("pwaInstallButton");

  if (!installButton) return;

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();

    deferredInstallPrompt = event;
    installButton.hidden = false;
  });

  installButton.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;

    const promptEvent = deferredInstallPrompt;

    deferredInstallPrompt = null;
    installButton.hidden = true;

    try {
      await promptEvent.prompt();

      const result = await promptEvent.userChoice;

      if (result && result.outcome === "accepted") {
        console.log("VIDHWAAN AIVidhya ഇൻസ്റ്റാൾ ചെയ്തു.");
      }

    } catch (error) {
      console.error("PWA installation failed:", error);
    }
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    installButton.hidden = true;

    console.log("VIDHWAAN AIVidhya PWA ഇൻസ്റ്റാളേഷൻ പൂർത്തിയായി.");
  });

  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  if (isStandalone) {
    installButton.hidden = true;
  }
})();
