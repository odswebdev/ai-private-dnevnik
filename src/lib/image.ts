/**
 * Фото профиля: превращаем выбранный файл в маленький квадратный data URL.
 *
 * Зачем сжимать: стор живёт в localStorage (~5 МБ на весь сайт), а снимок с
 * телефона — это 3–8 МБ. Кадрируем по центру до 256×256 и кодируем в webp
 * (или jpeg, если браузер не умеет webp) — на выходе 20–40 КБ.
 */

/** Больше этого файл не принимаем — иначе браузер задумается надолго. */
export const AVATAR_MAX_FILE_BYTES = 8 * 1024 * 1024;

/** Предел длины строки аватара в сторе (страховка от раздутого localStorage). */
export const AVATAR_MAX_DATA_LENGTH = 400_000;

const SIDE = 256;

/** Похоже ли значение на картинку-аватар, а не на произвольную строку. */
export function isAvatarData(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 22 &&
    value.length <= AVATAR_MAX_DATA_LENGTH &&
    /^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(value)
  );
}

export class AvatarError extends Error {}

function loadBitmap(file: File): Promise<{ source: CanvasImageSource; width: number; height: number }> {
  if (typeof createImageBitmap === "function") {
    return createImageBitmap(file, { imageOrientation: "from-image" }).then(
      (bitmap) => ({
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
      }),
    );
  }
  // Safari до 16 и старые движки: обычный Image по object URL.
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      resolve({ source: image, width: image.naturalWidth, height: image.naturalHeight });
      URL.revokeObjectURL(url);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new AvatarError("Не удалось прочитать изображение"));
    };
    image.src = url;
  });
}

function encode(source: CanvasImageSource, width: number, height: number, side: number, quality: number) {
  const canvas = document.createElement("canvas");
  canvas.width = side;
  canvas.height = side;
  const context = canvas.getContext("2d");
  if (!context) throw new AvatarError("Браузер не дал нарисовать фото");
  // Кроп по центру: берём самую большую квадратную область.
  const edge = Math.min(width, height);
  context.drawImage(
    source,
    (width - edge) / 2,
    (height - edge) / 2,
    edge,
    edge,
    0,
    0,
    side,
    side,
  );
  const webp = canvas.toDataURL("image/webp", quality);
  if (webp.startsWith("data:image/webp")) return webp;
  return canvas.toDataURL("image/jpeg", quality);
}

/** Файл → data URL 256×256, пригодный для аватара. */
export async function fileToAvatar(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new AvatarError("Это не изображение — выберите png, jpeg или webp");
  }
  if (file.size > AVATAR_MAX_FILE_BYTES) {
    throw new AvatarError("Файл больше 8 МБ — выберите снимок поменьше");
  }
  const { source, width, height } = await loadBitmap(file);
  if (!width || !height) throw new AvatarError("Пустое изображение");

  let data = encode(source, width, height, SIDE, 0.85);
  if (data.length > AVATAR_MAX_DATA_LENGTH) {
    data = encode(source, width, height, 192, 0.7);
  }
  if (data.length > AVATAR_MAX_DATA_LENGTH) {
    throw new AvatarError("Не удалось сжать фото — попробуйте другое");
  }
  return data;
}
