
function fail(message) {
  throw new Error(`ദിവസത്തെ JSON പരിശോധന പരാജയപ്പെട്ടു: ${message}`);
}

function requireString(value, field) {
  if (typeof value !== "string" || value.trim().length === 0) {
    fail(`${field} ശൂന്യമല്ലാത്ത ഒരു ടെക്സ്റ്റ് ആയിരിക്കണം.`);
  }
}

function requireArray(value, field, minimum = 1) {
  if (!Array.isArray(value)) {
    fail(`${field} ഒരു array ആയിരിക്കണം.`);
  }

  if (value.length < minimum) {
    fail(`${field}-ൽ കുറഞ്ഞത് ${minimum} ഇനങ്ങളെങ്കിലും ഉണ്ടായിരിക്കണം.`);
  }
}

/*
 * ടെക്സ്റ്റിൽ literal backslash+n ഉണ്ടോ എന്ന് പരിശോധിക്കുന്നു.
 *
 * യഥാർത്ഥ line breaks അനുവദനീയമാണ്.
 * ഈ പരിശോധന ഉള്ളടക്കം മാറ്റുകയോ normalize ചെയ്യുകയോ ചെയ്യില്ല.
 */
function validateTextFormatting(value, field = "content") {
  if (typeof value === "string") {
    if (/\\n/.test(value)) {
      fail(
        `${field}-ൽ literal \\n sequence ഉണ്ട്. ` +
        "യഥാർത്ഥ line break ഉപയോഗിക്കുക അല്ലെങ്കിൽ ടെക്സ്റ്റ് തിരുത്തുക."
      );
    }

    return;
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      validateTextFormatting(item, `${field}[${index}]`);
    });

    return;
  }

  if (value && typeof value === "object") {
    Object.entries(value).forEach(([key, item]) => {
      validateTextFormatting(item, `${field}.${key}`);
    });
  }
}

export function validateDayContent(content, expectedDay) {
  if (!content || typeof content !== "object") {
    fail("Root content ഒരു object ആയിരിക്കണം.");
  }

  /*
   * ടെക്സ്റ്റ് ഫോർമാറ്റിംഗ് പരിശോധന
   *
   * മറ്റു പരിശോധനകൾക്ക് മുമ്പ് ഇത് നടത്തുന്നു.
   * തെറ്റായ line-break ടെക്സ്റ്റ് വ്യക്തമായ പിശകോടെ
   * നിരസിക്കപ്പെടും.
   */

  validateTextFormatting(content);

  /*
   * അടിസ്ഥാന തിരിച്ചറിയൽ വിവരങ്ങൾ
   */

  if (Number(content.day) !== Number(expectedDay)) {
    fail(
      `day ${expectedDay} ആയിരിക്കണം. ലഭിച്ചത് ${content.day}.`
    );
  }

  requireString(content.courseDate, "courseDate");
  requireString(content.publishAt, "publishAt");
  requireString(content.title, "title");
  requireString(content.introduction, "introduction");

  /*
   * പാഠഭാഗങ്ങൾ
   */

  requireArray(content.sections, "sections", 4);

  content.sections.forEach((section, index) => {
    if (!section || typeof section !== "object") {
      fail(`sections[${index}] ഒരു object ആയിരിക്കണം.`);
    }

    requireString(
      section.heading,
      `sections[${index}].heading`
    );

    if (
      section.subheading !== undefined &&
      section.subheading !== null
    ) {
      requireString(
        section.subheading,
        `sections[${index}].subheading`
      );
    }

    requireArray(
      section.paragraphs,
      `sections[${index}].paragraphs`,
      1
    );

    section.paragraphs.forEach((paragraph, paragraphIndex) => {
      requireString(
        paragraph,
        `sections[${index}].paragraphs[${paragraphIndex}]`
      );
    });

    if (!section.example || typeof section.example !== "object") {
      fail(`sections[${index}].example ഒരു object ആയിരിക്കണം.`);
    }

    requireString(
      section.example.title,
      `sections[${index}].example.title`
    );

    requireString(
      section.example.content,
      `sections[${index}].example.content`
    );
  });

  /*
   * പരിശീലനം
   */

  if (!content.practice || typeof content.practice !== "object") {
    fail("practice ഒരു object ആയിരിക്കണം.");
  }

  requireString(
    content.practice.title,
    "practice.title"
  );

  requireString(
    content.practice.instruction,
    "practice.instruction"
  );

  /*
   * പ്രധാന കാര്യങ്ങൾ
   */

  requireArray(
    content.keyTakeaways,
    "keyTakeaways",
    3
  );

  content.keyTakeaways.forEach((item, index) => {
    requireString(
      item,
      `keyTakeaways[${index}]`
    );
  });

  /*
   * MCQ ചോദ്യങ്ങൾ
   */

  if (!Array.isArray(content.mcqs)) {
    fail("mcqs ഒരു array ആയിരിക്കണം.");
  }

  if (content.mcqs.length !== 5) {
    fail(
      `mcqs-ൽ കൃത്യമായി 5 ചോദ്യങ്ങൾ ഉണ്ടായിരിക്കണം. ലഭിച്ചത് ${content.mcqs.length}.`
    );
  }

  content.mcqs.forEach((mcq, index) => {
    if (!mcq || typeof mcq !== "object") {
      fail(`mcqs[${index}] ഒരു object ആയിരിക്കണം.`);
    }

    requireString(
      mcq.question,
      `mcqs[${index}].question`
    );

    if (!Array.isArray(mcq.options)) {
      fail(
        `mcqs[${index}].options ഒരു array ആയിരിക്കണം.`
      );
    }

    if (mcq.options.length !== 4) {
      fail(
        `mcqs[${index}]-ൽ കൃത്യമായി 4 ഉത്തര ഓപ്ഷനുകൾ ഉണ്ടായിരിക്കണം.`
      );
    }

    const normalizedOptions = mcq.options.map(
      (option, optionIndex) => {
        requireString(
          option,
          `mcqs[${index}].options[${optionIndex}]`
        );

        return option.trim().toLowerCase();
      }
    );

    if (
      new Set(normalizedOptions).size !==
      normalizedOptions.length
    ) {
      fail(
        `mcqs[${index}]-ൽ ആവർത്തിക്കുന്ന ഉത്തര ഓപ്ഷനുകളുണ്ട്.`
      );
    }

    if (
      !Number.isInteger(mcq.answer) ||
      mcq.answer < 0 ||
      mcq.answer > 3
    ) {
      fail(
        `mcqs[${index}].answer 0 മുതൽ 3 വരെയുള്ള integer ആയിരിക്കണം.`
      );
    }

    requireString(
      mcq.explanation,
      `mcqs[${index}].explanation`
    );
  });

  /*
   * AI അപ്‌ഡേറ്റ്
   *
   * സ്ഥിരീകരിച്ച വാർത്തകൾ ലഭ്യമല്ലെങ്കിൽ
   * ഇത് disabled ആയിരിക്കാം.
   */

  if (
    !content.aiUpdate ||
    typeof content.aiUpdate !== "object"
  ) {
    fail("aiUpdate ഒരു object ആയിരിക്കണം.");
  }

  if (typeof content.aiUpdate.enabled !== "boolean") {
    fail("aiUpdate.enabled ഒരു boolean ആയിരിക്കണം.");
  }

  requireString(
    content.aiUpdate.title,
    "aiUpdate.title"
  );

  if (!Array.isArray(content.aiUpdate.items)) {
    fail("aiUpdate.items ഒരു array ആയിരിക്കണം.");
  }

  if (!content.aiUpdate.enabled) {
    if (content.aiUpdate.items.length !== 0) {
      fail(
        "aiUpdate disabled ആണെങ്കിൽ items ശൂന്യമായിരിക്കണം."
      );
    }
  }

  /*
   * അന്തിമ പരിശോധനാ ഫലം
   */

  return {
    valid: true,
    day: Number(expectedDay),
    mcqCount: content.mcqs.length,
    sectionCount: content.sections.length
  };
}
