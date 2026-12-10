"use client";

import { useActionState, useState } from "react";
import { deletePhoto, updatePhoto, type ProfileFormState } from "@/app/actions/profil";

// Only rules out absurd files: the photo is shrunk to ~30 KB before being sent,
// and the server refuses anything over 200 KB. Phone photos often weigh 3-6 MB.
const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 Mo
const SIZE = 256;

// Shrinks the chosen image to a 256×256 square JPEG in the browser, before sending it.
async function toSquareJpeg(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    SIZE,
    SIZE,
  );
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

export function PhotoForm({ hasPhoto }: { hasPhoto: boolean }) {
  const [preview, setPreview] = useState<string>("");
  const [localError, setLocalError] = useState<string>("");
  const [fileInputKey, setFileInputKey] = useState(0);

  // One state for both buttons: the message shown is always the result of the last action.
  const [state, formAction, pending] = useActionState<ProfileFormState, FormData>(async (prev, formData) => {
    setLocalError("");
    const result = formData.get("intent") === "delete" ? await deletePhoto() : await updatePhoto(prev, formData);
    if (!result.error) {
      // Saved or deleted: clear the preview and the chosen file.
      setPreview("");
      setFileInputKey((k) => k + 1);
    }
    return result;
  }, {});

  async function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    setLocalError("");
    setPreview("");
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return setLocalError("Choisissez une image (JPEG, PNG…).");
    if (file.size > MAX_FILE_BYTES) return setLocalError("Image trop lourde : 15 Mo maximum.");
    try {
      setPreview(await toSquareJpeg(file));
    } catch {
      setLocalError("Impossible de lire cette image. Essayez avec une autre photo.");
    }
  }

  const error = localError || state.error;

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="photo" value={preview} />
      <label className="block">
        <span className="text-base font-medium text-zinc-800">Choisir une photo</span>
        <input
          key={fileInputKey}
          type="file"
          accept="image/*"
          onChange={onFileChange}
          className="mt-1 block min-h-11 w-full text-base text-zinc-800 file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-zinc-100 file:px-4 file:font-medium"
        />
      </label>
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element -- local preview of the resized image
        <img src={preview} alt="Aperçu de la nouvelle photo" width={96} height={96} className="rounded-full" />
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          name="intent"
          value="save"
          disabled={!preview || pending}
          className="min-h-11 rounded-lg bg-emerald-800 px-4 text-base font-semibold text-white hover:bg-emerald-900 disabled:opacity-60"
        >
          {pending ? "Patientez…" : "Enregistrer la photo"}
        </button>
        {hasPhoto && (
          <button
            type="submit"
            name="intent"
            value="delete"
            disabled={pending}
            className="min-h-11 rounded-lg border border-zinc-300 bg-white px-4 text-base font-medium text-zinc-800 hover:bg-zinc-100 disabled:opacity-60"
          >
            Supprimer la photo
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-800">
          {error}
        </p>
      )}
      {!error && state.message && (
        <p role="status" className="text-sm text-emerald-900">
          {state.message}
        </p>
      )}
    </form>
  );
}
