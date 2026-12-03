/**
 * Local Apache-2.0 Biometric Service Client (OpenCV YuNet + SFace on 127.0.0.1:8090)
 * Replaces AWS Rekognition with zero external API cost and zero biometric disk persistence.
 */

export interface LocalFaceBox {
  BoundingBox: {
    Left: number;
    Top: number;
    Width: number;
    Height: number;
  };
  Confidence: number;
}

export interface LocalFaceCompareResult {
  matched: boolean;
  similarity: number;
  cosine: number;
  sourceFaces: number;
  targetFaces: number;
}

function getFaceServiceUrl(): string {
  return (process.env.FACE_SERVICE_URL || 'http://127.0.0.1:8090').replace(/\/+$/, '');
}

export async function detectLocalFaces(imageBase64: string): Promise<LocalFaceBox[] | null> {
  try {
    const res = await fetch(`${getFaceServiceUrl()}/detect-faces`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(4500),
      body: JSON.stringify({ image_base64: imageBase64 }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data?.faces) ? data.faces : null;
  } catch {
    return null;
  }
}

export async function compareLocalFaces(
  sourceBase64: string,
  targetBase64: string
): Promise<LocalFaceCompareResult | null> {
  try {
    const res = await fetch(`${getFaceServiceUrl()}/compare`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(6000),
      body: JSON.stringify({
        source_base64: sourceBase64,
        target_base64: targetBase64,
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (typeof data?.similarity !== 'number') return null;
    return data as LocalFaceCompareResult;
  } catch {
    return null;
  }
}

export interface LocalCardOcrResult {
  ok: boolean;
  lines: string[];
  text: string;
}

/**
 * Extracts text lines from a physical ID card via the local RapidOCR service.
 */
export async function ocrLocalCard(imageBase64: string): Promise<LocalCardOcrResult | null> {
  try {
    const res = await fetch(`${getFaceServiceUrl()}/ocr`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(6000),
      body: JSON.stringify({ image_base64: imageBase64 }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.ok || !Array.isArray(data?.lines)) return null;
    return data as LocalCardOcrResult;
  } catch {
    return null;
  }
}
