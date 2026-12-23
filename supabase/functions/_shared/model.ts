export class RequestError extends Error {
  status: number;
  constructor(
    message: string,
    status: number
  ) {
    super(message);
    this.status=status;
  }
}

export function isObject(
  value: unknown
): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

export async function requestModel(
  input: unknown,
  instructions: string,
  schema: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const secret = Deno.env.get("OPENAI_API_KEY");

  if (!secret) {
    throw new RequestError(
      "The AI service is not configured.",
      503
    );
  }

  const response = await fetch(
    "https://api.openai.com/v1/responses",
    {
      method: "POST",
      signal: AbortSignal.timeout(45_000),
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model:
          Deno.env.get("OPENAI_MODEL") ||
          "gpt-4.1-mini",
        store: false,
        max_output_tokens: 2200,
        instructions,
        input: JSON.stringify(input),
        text: {
          format: {
            type: "json_schema",
            name: "offerly_result",
            strict: true,
            schema,
          },
        },
      }),
    }
  );

  if (!response.ok) {
    console.error("OpenAI request status:", response.status);

    throw new RequestError(
      response.status === 429
        ? "The AI service is busy or its usage limit was reached. Please try again later."
        : "Could not generate an AI response. Please try again.",
      response.status === 429 ? 429 : 502
    );
  }

  const data = await response.json();

  if (data.status !== "completed") {
    throw new RequestError(
      "The AI response was incomplete. Please try again.",
      502
    );
  }

  const content = (data.output || []).flatMap(
    (item: { content?: unknown[] }) =>
      Array.isArray(item.content) ? item.content : []
  );

  if (
    content.some(
      (item: { type?: string }) =>
        item.type === "refusal"
    )
  ) {
    throw new RequestError(
      "The AI could not draft a response to this question.",
      422
    );
  }

  const output = content
    .filter(
      (item: { type?: string; text?: unknown }) =>
        item.type === "output_text" &&
        typeof item.text === "string"
    )
    .map((item: { text: string }) => item.text)
    .join("");

  if (!output) {
    throw new RequestError(
      "The AI returned an empty response.",
      502
    );
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(output);
  } catch {
    throw new RequestError(
      "The AI returned an invalid response.",
      502
    );
  }

  if (!isObject(parsed)) {
    throw new RequestError(
      "The AI returned an invalid response.",
      502
    );
  }

  return parsed;
}

// Only these saved fields can be sent for drafting.
export function professionalBackground(
  profile: Record<string, unknown>
) {
  const background: Record<string, unknown> = {};

  const textFields = [
    "careerStage", "technicalSkills", "professionalSkills", "awards",
    "leadership", "volunteering", "languages", "certificationNotes",
    "differentiator", "additionalBackground",
    "professionalSummary",
    "careerMotivation",
    "keyAchievements",
    "projectExample",
    "technicalExperience",
    "skills",
    "preferredJobTitles",
    "preferredIndustries",
  ];

  for (const key of textFields) {
    if (typeof profile[key] === "string") {
      const value = (profile[key] as string)
        .trim()
        .slice(0, 1500);

      if (value) background[key] = value;
    }
  }

  const collections: Record<string, string[]> = {
    education: [
      "school",
      "degree",
      "degreeType",
      "minor",
      "startDate",
      "endDate",
      "graduationStatus",
      "coursework",
    ],
    experience: [
      "company",
      "jobTitle",
      "startDate",
      "endDate",
      "description",
    ],
    projects: ["name", "description"],
    certifications: ["name", "issuer"],
  };

  for (const [collection, keys] of Object.entries(collections)) {
    const source = profile[collection];

    if (!Array.isArray(source)) continue;

    const entries = source
      .slice(0, 4)
      .filter(isObject)
      .map((entry) => {
        const cleaned: Record<string, string> = {};

        for (const key of keys) {
          const sourceValue = entry[key];

          if (typeof sourceValue !== "string") continue;

          const value = sourceValue.trim().slice(0, 1200);

          if (value) cleaned[key] = value;
        }

        return cleaned;
      })
      .filter((entry) => Object.keys(entry).length > 0);

    if (entries.length) {
      background[collection] = entries;
    }
  }

  return background;
}

