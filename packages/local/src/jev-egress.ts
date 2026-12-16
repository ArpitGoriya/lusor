import { jevAsk } from "./jev.js";
import { JevError, isJevText, type JevImage, type JevQuestion, type JevText } from "./checker.js";

type JevRequest = JevImage[] | Record<string, JevImage> | JevText;
interface JevTextFilter { scrubDeep<T>(value: T): T }

const IMAGE_REF = /`([^`]+)`/g;

function filterQuestion(question: JevQuestion, filter: JevTextFilter): JevQuestion {
  const instructions = filter.scrubDeep(question.instructions);
  for (const [, ref] of question.instructions.matchAll(IMAGE_REF)) {
    if (!instructions.includes(`\`${ref}\``)) throw new Error(`a redaction removed the ${ref} reference from a question's instructions`);
  }
  if (question.type !== "choice") return { ...question, instructions };
  const criteria: Record<string, string | null> = {};
  for (const [key, value] of Object.entries(question.criteria)) {
    const scrubbed = value === null ? null : filter.scrubDeep(value);
    if (value !== null && scrubbed !== null && value.trim() !== "" && scrubbed.trim() === "") {
      throw new Error(`a redaction emptied the criteria "${key}"`);
    }
    criteria[key] = scrubbed;
  }
  return { type: "choice", instructions, criteria };
}

function filterJevRequest<T extends JevRequest>(images: T, questions: Record<string, JevQuestion>, filter: JevTextFilter):
  { images: T; questions: Record<string, JevQuestion> } {
  const filtered = Object.fromEntries(Object.entries(questions).map(([id, q]) => [id, filterQuestion(q, filter)]));
  const payload = isJevText(images) ? { kind: "text" as const, state: filter.scrubDeep(images.state) } : images;
  return { images: payload as T, questions: filtered };
}

export function jevAskThrough(filter: JevTextFilter, onPictureRead?: () => void): typeof jevAsk {
  return (purpose, images, questions, opts) => {
    let request: { images: typeof images; questions: Record<string, JevQuestion> };
    try { request = filterJevRequest(images, questions, filter); } catch {
      return Promise.reject(new JevError(`the screen checker was not asked: the request could not pass the egress filter (${purpose})`));
    }
    if (!isJevText(request.images)) onPictureRead?.();
    return jevAsk(purpose, request.images, request.questions, opts);
  };
}
