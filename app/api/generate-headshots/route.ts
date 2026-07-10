import { NextResponse } from "next/server";
import OpenAI, { toFile } from "openai";
import {
  HEADSHOT_STYLES,
  MAX_SELFIE_BYTES,
  type GeneratedHeadshot,
} from "@/lib/headshot";

export const runtime = "nodejs";
export const maxDuration = 120;

type ApiError = {
  error?: {
    code?: string;
    message?: string;
    type?: string;
  };
  status?: number;
  message?: string;
};

function friendlyApiError(error: unknown): { status: number; message: string } {
  const apiError = error as ApiError;
  const code = apiError.error?.code;
  const status = apiError.status ?? 500;

  if (code === "moderation_blocked") {
    return {
      status: 400,
      message:
        "That photo or prompt could not be processed. Try a clear, work-appropriate selfie with one visible face.",
    };
  }

  if (status === 401) {
    return {
      status: 500,
      message: "The OpenAI API key is not valid. Check OPENAI_API_KEY in .env.local.",
    };
  }

  if (status === 429) {
    return {
      status: 429,
      message: "OpenAI is rate limiting requests right now. Wait a moment and try again.",
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    message:
      apiError.error?.message ??
      apiError.message ??
      "Headshot generation failed. Try again with a clearer selfie.",
  };
}

function normalizeFormat(format: FormDataEntryValue | null): "jpeg" | "png" | "webp" {
  return format === "png" || format === "webp" ? format : "jpeg";
}

function normalizeQuality(quality: FormDataEntryValue | null): "low" | "medium" | "high" {
  return quality === "low" || quality === "high" ? quality : "medium";
}

export async function POST(request: Request) {
  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(
      {
        message:
          "Add OPENAI_API_KEY to .env.local before generating headshots.",
      },
      { status: 500 },
    );
  }

  const formData = await request.formData();
  const image = formData.get("image");

  if (!(image instanceof File)) {
    return NextResponse.json({ message: "Upload a selfie image first." }, { status: 400 });
  }

  if (!image.size) {
    return NextResponse.json({ message: "Choose a photo that is not empty." }, { status: 400 });
  }

  if (!image.type.startsWith("image/")) {
    return NextResponse.json(
      { message: "Use a common image format like PNG, JPEG, WebP, or HEIC." },
      { status: 400 },
    );
  }

  if (image.size > MAX_SELFIE_BYTES) {
    return NextResponse.json(
      { message: "Use a photo smaller than 15 MB for this MVP." },
      { status: 400 },
    );
  }

  const quality = normalizeQuality(formData.get("quality"));
  const outputFormat = normalizeFormat(formData.get("outputFormat"));
  const mimeType = `image/${outputFormat === "jpg" ? "jpeg" : outputFormat}`;
  const imageBytes = Buffer.from(await image.arrayBuffer());
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  try {
    const images = await Promise.all(
      HEADSHOT_STYLES.map(async (style) => {
        const uploadable = await toFile(imageBytes, image.name || "selfie.jpg", {
          type: image.type || "image/jpeg",
        });

        const response = await openai.images.edit({
          model: "gpt-image-2",
          image: uploadable,
          prompt: style.prompt,
          n: 1,
          size: "1024x1536",
          quality,
          output_format: outputFormat,
        } as never);

        const b64 = response.data?.[0]?.b64_json;
        if (!b64) {
          throw new Error(`OpenAI returned no image for ${style.name}.`);
        }

        return {
          id: `${style.id}-${crypto.randomUUID()}`,
          style: style.name,
          b64,
          mimeType,
        } satisfies GeneratedHeadshot;
      }),
    );

    return NextResponse.json({
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      images,
    });
  } catch (error) {
    const friendly = friendlyApiError(error);
    return NextResponse.json({ message: friendly.message }, { status: friendly.status });
  }
}
