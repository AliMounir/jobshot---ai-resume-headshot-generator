export const MAX_SELFIE_BYTES = 15 * 1024 * 1024;
export const STORAGE_KEY = "jobshot.generations.v1";
export const MAX_STORED_GENERATIONS = 2;

export type HeadshotStyle = {
  id: string;
  name: string;
  description: string;
  prompt: string;
};

export type GeneratedHeadshot = {
  id: string;
  style: string;
  b64: string;
  mimeType: string;
  favorite?: boolean;
};

export type Generation = {
  id: string;
  createdAt: string;
  images: GeneratedHeadshot[];
};

export const HEADSHOT_STYLES: HeadshotStyle[] = [
  {
    id: "executive",
    name: "Executive",
    description: "Tailored, confident, boardroom-ready.",
    prompt:
      "Create a photorealistic professional headshot based on the reference selfie. Preserve the person's identity, facial structure, skin tone, hair, and natural expression. Style: executive resume portrait, tailored suit or blazer, neutral studio background, confident posture, soft professional lighting, realistic camera depth of field. Do not add text, logos, badges, or watermarks.",
  },
  {
    id: "modern-linkedin",
    name: "Modern LinkedIn",
    description: "Approachable business casual profile photo.",
    prompt:
      "Create a photorealistic professional headshot based on the reference selfie. Preserve the person's identity, facial structure, skin tone, hair, and natural expression. Style: modern LinkedIn profile photo, approachable business-casual outfit, softly blurred contemporary office background, friendly confident expression, clean natural lighting. Do not add text, logos, badges, or watermarks.",
  },
  {
    id: "creative-professional",
    name: "Creative Professional",
    description: "Warm, polished, and personal.",
    prompt:
      "Create a photorealistic professional headshot based on the reference selfie. Preserve the person's identity, facial structure, skin tone, hair, and natural expression. Style: creative professional portrait, refined smart-casual wardrobe, subtle warm background with restrained color, editorial-quality lighting, polished but not overly formal. Do not add text, logos, badges, or watermarks.",
  },
  {
    id: "clean-resume",
    name: "Clean Resume",
    description: "Simple, formal, and application-safe.",
    prompt:
      "Create a photorealistic professional headshot based on the reference selfie. Preserve the person's identity, facial structure, skin tone, hair, and natural expression. Style: clean resume headshot, simple formal top or blazer, plain light background, even lighting, centered crop from chest up, realistic and conservative. Do not add text, logos, badges, or watermarks.",
  },
];

export function validateImageFile(file: File): string | null {
  if (!file.size) {
    return "Choose a photo that is not empty.";
  }

  if (!file.type.startsWith("image/")) {
    return "Use a common image format like PNG, JPEG, WebP, HEIC, or another photo file.";
  }

  if (file.size > MAX_SELFIE_BYTES) {
    return "Use a photo smaller than 15 MB for this MVP.";
  }

  return null;
}

export function dataUrlForImage(image: GeneratedHeadshot): string {
  return `data:${image.mimeType};base64,${image.b64}`;
}
