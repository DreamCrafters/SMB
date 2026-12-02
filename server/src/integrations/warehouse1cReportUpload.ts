import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { rename, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * Приём отчёта 1С запросом: служба 1С присылает файл `POST /api/upload-report`
 * с Basic Auth, а сайт только кладёт его в папку отчётов. Разбор, остатки и
 * журнал остаются за читателем папки (`warehouse1cReportsFolder.ts`): приём не
 * пишет журнал, иначе файл, который скрипт присылает заново на каждом запуске,
 * засорял бы его.
 */

/** Предел имени файла в байтах UTF-8: имя целиком лежит в файловой системе. */
export const maxWarehouse1cUploadFileNameBytes = 200;

export type Warehouse1cUploadCredentials = { user: string; password: string };

/** Разбор `Authorization: Basic base64(user:pass)`; битое значение — `undefined`. */
export function readBasicCredentials(
  header: string | string[] | undefined,
): Warehouse1cUploadCredentials | undefined {
  const value = Array.isArray(header) ? header[0] : header;

  if (typeof value !== "string") return undefined;

  const match = /^basic[ \t]+([A-Za-z0-9+/]+={0,2})[ \t]*$/iu.exec(value);
  const encoded = match?.[1];

  if (encoded === undefined) return undefined;

  const decoded = Buffer.from(encoded, "base64");

  // Node читает base64 снисходительно: «битым» считаем всё, что не кодируется обратно.
  if (decoded.toString("base64") !== encoded) return undefined;

  const text = decoded.toString("utf8");
  const separator = text.indexOf(":");

  return separator === -1
    ? undefined
    : { user: text.slice(0, separator), password: text.slice(separator + 1) };
}

/**
 * Сравнение в постоянное время: обе стороны сводятся к SHA-256, поэтому не
 * выдаётся ни длина значения, ни место первого расхождения, а имя и пароль
 * проверяются оба — по ответу не узнать, какое из них неверно.
 */
export function matchesUploadCredentials(
  provided: Warehouse1cUploadCredentials,
  expected: Warehouse1cUploadCredentials,
) {
  const userMatches = timingSafeEqual(
    sha256(provided.user),
    sha256(expected.user),
  );
  const passwordMatches = timingSafeEqual(
    sha256(provided.password),
    sha256(expected.password),
  );

  return userMatches && passwordMatches;
}

function sha256(value: string) {
  return createHash("sha256").update(value, "utf8").digest();
}

/**
 * Имя файла становится именем в папке отчётов, поэтому путь из него собрать
 * нельзя: никаких разделителей, скрытых имён (их читатель пропускает) и
 * управляющих символов. Кириллица допустима.
 */
export function readUploadFileName(value: string): string | undefined {
  const name = value.trim();

  if (name === "" || name.startsWith(".")) return undefined;
  if (/[/\\\u0000-\u001f\u007f]/u.test(name)) return undefined;
  if (Buffer.byteLength(name, "utf8") > maxWarehouse1cUploadFileNameBytes) {
    return undefined;
  }

  return name;
}

export function isXlsxFileName(name: string) {
  return /\.xlsx$/iu.test(name);
}

/**
 * Атомарная запись: сначала скрытый временный файл (читатель пропускает имена с
 * точкой), затем `rename` на настоящее имя, поэтому читатель никогда не увидит
 * недописанный файл. Файл с тем же именем перезаписывается — у него новое время
 * изменения, и читатель прочитает его заново. При сбое временный файл
 * удаляется, а ошибка уходит вызывающему.
 */
export async function saveUploadedReport({
  directory,
  fileName,
  content,
}: {
  directory: string;
  fileName: string;
  content: Buffer;
}) {
  const temporaryPath = join(directory, `.upload-${randomUUID()}.tmp`);

  try {
    await writeFile(temporaryPath, content, { flag: "wx" });
    await rename(temporaryPath, join(directory, fileName));
  } catch (error) {
    await unlink(temporaryPath).catch(() => {});
    throw error;
  }
}
